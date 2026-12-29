import { errorText } from '@/lib/error-text'
import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { WordListsApi } from '@/lib/api/word-lists'
import { onOtherUser } from '@/lib/auth/user-change'
import { lookupDictionary } from '@/lib/llm/dictionaryLookup'
import { writableRaw } from '@/lib/svelte.svelte'
import { lookUpAll, type Answer } from '@/lib/word-lists/lookup'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
import { llmApiKey } from './app'

type Word = WordListDto.Output.Word
type Entry = PhraseDto.Output.Get

interface Lookup {
  listId?: number
  isBusy?: boolean
  isStopping?: boolean
  total?: number
  done?: number
  /** Words that AI knew nothing about. */
  missed?: number
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
  /** It is paid for but could not be saved. */
  unsaved?: Answer<Word, Entry>
}

/** Enough for five phrases with their parts; what is not used costs nothing. */
const MAX_TOKENS = 4000

/** Entries by AI for the words of a list that the dictionary lacks; one list at a time. */
export const listLookup = writableRaw<Lookup>({})
/** Goes up whenever entries were saved, so that the list can look its words up again. */
export const lookedUpCount = writableRaw<number>(0)
/** Changes with the user, so that nobody gets the answers of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  listLookup.value = {}
})

const update = (news: Lookup) =>
  (listLookup.value = { ...listLookup.value, ...news })

/** Costs the user tokens, so call it only for a tap. Goes on when the screen is left. */
export async function lookUpWords(listId: number, words: Word[]) {
  const { isBusy, unsaved } = listLookup.value
  if (isBusy) return
  if (!llmApiKey.value) {
    listLookup.value = { listId, needsKey: true, ...(unsaved && { unsaved }) }
    return
  }
  const asked = owner
  const isGone = () => asked !== owner
  const texts = [...words, ...(unsaved?.words ?? [])].map((w) => w.charText)
  listLookup.value = {
    listId,
    isBusy: true,
    total: new Set(texts).size,
    done: 0,
    missed: 0,
  }
  try {
    const failed = await lookUpAll(words, unsaved, {
      ask: (texts) => lookupDictionary(texts, MAX_TOKENS),
      save: (found) => save(found, isGone),
      onProgress: (count, missed) =>
        update({
          done: (listLookup.value.done ?? 0) + count,
          missed: (listLookup.value.missed ?? 0) + missed,
        }),
      isStopping: () => !!listLookup.value.isStopping,
      isGone,
    })
    if (failed && !isGone())
      update({ unsaved: failed, error: 'The answers could not be saved.' })
  } catch (error) {
    if (!isGone())
      update({
        error: errorText(error),
      })
  }
  if (!isGone()) update({ isBusy: false, isStopping: false })
}

/** The request that is on its way is paid for, so it is still finished. */
export function stopLookup() {
  if (listLookup.value.isBusy) update({ isStopping: true })
}

async function save(
  found: { word: Word; entries: Entry[] }[],
  isGone: () => boolean,
): Promise<boolean> {
  // two spellings of a word have the same answer
  const entries = [...new Set(found.flatMap((item) => item.entries))]
  const saved = await LocalDictionaryApi.addPhrases(
    entries.map((entry) => ({
      ...entry,
      definitions: entry.definitions ?? [],
      segments: entry.segments.map((segment) => ({
        ...segment,
        definitions: segment.definitions ?? [],
      })),
    })),
  )
  if (!saved.length) return false
  LocalDictionaryApi.forgetSearches()
  for (const { word, entries } of found) {
    const [entry] = entries
    if (isGone()) return true
    // with several readings, the user chooses
    if (entry && entries.length === 1)
      await WordListsApi.setReading(word.listId, word.id, entry)
  }
  lookedUpCount.value++
  return true
}
