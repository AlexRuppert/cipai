import { GrammarApi } from '@/lib/api/grammar'
import { ReaderApi } from '@/lib/api/reader'
import { onOtherUser } from '@/lib/auth/user-change'
import { entryOf } from '@/lib/grammar/catalogue'
import { hasHanzi, readWords, type GrammarPoint } from '@/lib/grammar/grammar'
import { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
import {
  MAX_NEW_WORDS,
  MAX_OWN_SENTENCES,
  roomFor,
  type OwnSentence,
  type SavedSentence,
} from '@/lib/grammar/own-sentences'
import { askGrammarSentences } from '@/lib/llm/grammarSentences'
import { MAX_LEARNING_WORDS, MIN_KNOWN_WORDS } from '@/lib/reader/text-wishes'
import { writableRaw } from '@/lib/svelte.svelte'
import { toaster } from '@/components/Toaster.svelte'
import { llmApiKey } from './app'

interface Writing {
  isBusy?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
  /** They are paid for but could not be saved. */
  unsaved?: OwnSentence[]
}

/** The sentences that AI wrote for this user, of all points. Null until they are loaded. */
export const ownSentences = writableRaw<SavedSentence[] | null>(null)
/** One request at a time, wherever it was started. */
export const sentenceWriting = writableRaw<Writing>({})
/** Changes with the user, so that nobody gets the sentences of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  ownSentences.value = null
  sentenceWriting.value = {}
})

/** Each time, because another device or a backup may have added some. */
export async function loadOwnSentences() {
  const asked = owner
  const before = ownSentences.value
  const loaded = await GrammarApi.sentences()
  if (asked !== owner) return null
  // what was added or removed meanwhile is newer
  if (loaded && ownSentences.value === before) ownSentences.value = loaded
  return ownSentences.value
}

/** Costs the user tokens, so call it only for a tap. Undefined if there are none. */
export async function writeSentences(
  points: GrammarPoint[],
  perPoint: number,
): Promise<SavedSentence[] | undefined> {
  // sentences that were not saved must not be lost
  if (sentenceWriting.value.isBusy || sentenceWriting.value.unsaved)
    return undefined
  if (!llmApiKey.value) {
    sentenceWriting.value = { needsKey: true }
    return undefined
  }
  const asked = owner
  sentenceWriting.value = { isBusy: true }
  try {
    const sentences = await ask(points, perPoint)
    return asked === owner ? await save(sentences) : undefined
  } catch (error) {
    if (asked === owner)
      sentenceWriting.value = {
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    return undefined
  }
}

async function ask(points: GrammarPoint[], perPoint: number) {
  const saved = await loadOwnSentences()
  if (!saved) throw new Error('Your sentences could not be loaded.')
  const wanted = points.flatMap((text) => {
    const entry = entryOf(text.id)
    const count = Math.min(perPoint, roomFor(text.id, saved))
    return entry && count ? [{ entry, text, count }] : []
  })
  if (!wanted.length)
    throw new Error(
      `There is only room for ${MAX_OWN_SENTENCES} sentences for each grammar point. Delete some there first.`,
    )
  const material = await ReaderApi.getMaterial({
    learning: MAX_LEARNING_WORDS,
    source: 'shaky',
    tagIds: [],
    withNewWords: false,
    isDaily: false,
  })
  if (!material) throw new Error('Your words could not be loaded.')
  if (material.knownWords < MIN_KNOWN_WORDS)
    throw new Error(
      `This works once you know ${MIN_KNOWN_WORDS} words. You know ${material.knownWords} now.`,
    )
  const readable = await onlyReadable(
    await askGrammarSentences(wanted, material, saved),
  )
  if (!readable.length)
    throw new Error('The sentences had too many words that are new to you.')
  return readable
}

/** AI may use words that the user does not know. The words of the pattern do not count. */
async function onlyReadable(sentences: OwnSentence[]): Promise<OwnSentence[]> {
  const others = sentences.map(({ marked }) =>
    readWords(marked).filter(({ part }) => !part || !hasHanzi(part)),
  )
  const words = new GrammarWords()
  await words.load(others.flat())
  return sentences.filter(
    (_, index) => words.missing(others[index]!).length <= MAX_NEW_WORDS,
  )
}

async function save(
  sentences: OwnSentence[],
): Promise<SavedSentence[] | undefined> {
  const asked = owner
  sentenceWriting.value = { isBusy: true, unsaved: sentences }
  const added = await GrammarApi.addSentences(sentences)
  if (asked !== owner) return undefined
  if (!added) {
    sentenceWriting.value = {
      unsaved: sentences,
      error: 'The sentences could not be saved.',
    }
    return undefined
  }
  sentenceWriting.value = {}
  ownSentences.value = [...(ownSentences.value ?? []), ...added]
  return added
}

/** Tries again to save what is paid for already. */
export async function saveSentencesAgain() {
  const { unsaved, isBusy } = sentenceWriting.value
  return unsaved && !isBusy ? save(unsaved) : undefined
}

/** Gives up sentences that could not be saved, or forgets why there are none. */
export function dismissSentences() {
  if (!sentenceWriting.value.isBusy) sentenceWriting.value = {}
}

/** Offers to undo it. False if it failed. */
export async function removeSentence(sentence: SavedSentence) {
  const asked = owner
  const isDone = await GrammarApi.removeSentence(sentence.id)
  if (!isDone || asked !== owner) return false
  ownSentences.value =
    ownSentences.value?.filter(({ id }) => id !== sentence.id) ?? null
  toaster.success({
    title: 'Sentence removed',
    action: { label: 'Undo', onClick: () => restore(sentence, asked) },
  })
  return true
}

async function restore(
  { point, marked, en, gap }: SavedSentence,
  asked: object,
) {
  if (asked !== owner) return
  const added = await GrammarApi.addSentences([
    { point, marked, en, ...(gap && { gap }) },
  ])
  if (added && asked === owner)
    ownSentences.value = [...(ownSentences.value ?? []), ...added]
}
