import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { ReaderApi } from '@/lib/api/reader'
import { onOtherUser } from '@/lib/auth/user-change'
import { errorText } from '@/lib/error-text'
import { suggestWords } from '@/lib/llm/suggestWords'
import { writableRaw } from '@/lib/svelte.svelte'
import { LookedUp } from '@/lib/transfer/looked-up.svelte'
import {
  isUnsaved,
  MAX_SUGGESTED_WORDS,
  type SuggestedWord,
} from '@/lib/word-lists/suggested-words'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { SvelteSet } from 'svelte/reactivity'
import { llmApiKey } from './app'

interface Suggestion {
  situation: string
  /** Of AI, for a list with these words. */
  title: string
  words: SuggestedWord[]
  lookedUp: LookedUp
  chosenIds: SvelteSet<number>
  /** The chosen reading of words with several. */
  readings: Record<string, number>
  /** AI knew no further words. */
  isComplete?: boolean
}

interface Asking {
  isBusy?: boolean
  needsKey?: boolean
  error?: string
}

/** The words for a situation. Kept until the app is closed, or others replace them. */
export const suggestion = writableRaw<Suggestion | null>(null)
export const asking = writableRaw<Asking>({})
/** What was typed, also if the user leaves before asking. */
export const situationDraft = writableRaw<string>('')
/** Changes with the user, so that nobody gets the words of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  suggestion.value = null
  asking.value = {}
  situationDraft.value = ''
})

const update = (news: Partial<Suggestion>) => {
  if (suggestion.value) suggestion.value = { ...suggestion.value, ...news }
}

export const chooseReadings = (readings: Record<string, number>) =>
  update({ readings })

export function dismissAsking() {
  if (!asking.value.isBusy) asking.value = {}
}

/** Undefined if there is no answer. */
async function ask(situation: string, not: SuggestedWord[]) {
  if (asking.value.isBusy) return undefined
  if (!llmApiKey.value) {
    asking.value = { needsKey: true }
    return undefined
  }
  const asked = owner
  asking.value = { isBusy: true }
  try {
    const material = await ReaderApi.getMaterial({
      learning: 0,
      source: 'shaky',
      tagIds: [],
      withNewWords: false,
      isDaily: false,
    })
    if (asked !== owner) return undefined
    if (!material) throw new Error('Your words could not be loaded.')
    const answer = await suggestWords(situation, material, not)
    if (asked !== owner) return undefined
    asking.value = {}
    return answer
  } catch (error) {
    if (asked === owner) asking.value = { error: errorText(error) }
    return undefined
  }
}

/** Costs the user tokens, so call it only for a tap. Returns whether there are words. */
export async function askForWords(situation: string): Promise<boolean> {
  const answer = await ask(situation, [])
  if (!answer) return false
  if (!answer.words.length) {
    asking.value = {
      error: 'AI found no words for this. Describe it in another way.',
    }
    return false
  }
  suggestion.value = {
    ...answer,
    situation,
    lookedUp: new LookedUp(),
    chosenIds: new SvelteSet(),
    readings: {},
  }
  await lookUpSuggested()
  return true
}

/** Other words for the same situation, after those that are there. */
export async function askForMore() {
  const current = suggestion.value
  if (!current) return
  const answer = await ask(current.situation, current.words)
  if (!answer) return
  const words = [...current.words, ...answer.words].slice(
    0,
    MAX_SUGGESTED_WORDS,
  )
  update({ words, isComplete: !answer.words.length })
  if (answer.words.length) await lookUpSuggested()
}

/** Returns whether it worked. */
export async function lookUpSuggested(): Promise<boolean> {
  if (!suggestion.value) return false
  const { lookedUp, words } = suggestion.value
  return lookedUp.load(words.map(({ charText }) => charText))
}

/**
 * Saves those that only AI knows as entries for everyone. Returns all of them as they are in the
 * dictionary, or null if that failed; then it can be tried again.
 */
export async function saveEntries(
  words: ReaderDto.Word[],
): Promise<ReaderDto.Word[] | null> {
  const missing = words.filter(isUnsaved)
  if (!missing.length || !suggestion.value) return words
  const { lookedUp, chosenIds } = suggestion.value
  const saved = await LocalDictionaryApi.addPhrases(
    missing.map((word) => ({
      ...word,
      definitions: word.definitions ?? [],
      segments: [],
    })),
  )
  if (!saved.length) return null
  LocalDictionaryApi.forgetSearches()
  if (!(await lookUpSuggested())) return null
  return words.flatMap((word) => {
    if (!isUnsaved(word)) return [word]
    const entry = lookedUp
      .readingsOf(word.charText)
      .find(({ key }) => key === word.key)
    if (!entry) return []
    // the choice stays if the next step fails
    if (chosenIds.delete(word.id)) chosenIds.add(entry.id)
    return [entry]
  })
}
