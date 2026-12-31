import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { ReaderApi } from '@/lib/api/reader'
import { mayBeText, wordOf } from '@/lib/reader/reading'
import { SENTENCE_LIMITS } from '@/lib/reader/sentence-explanation'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { hasHanzi } from '@/lib/grammar/grammar'

type Phrase = PhraseDto.Output.Get

export interface Found {
  results: Phrase[]
  /** Of a sentence that has no entry itself, in its order. */
  words: Phrase[]
  /** What was searched instead, if the text itself found nothing. */
  searchedFor?: string
}

const essence = (text: string) => text.replaceAll(/[^\p{L}\p{N}]/gu, '')

/** Copied sentences and idioms often end with a full stop, which entries do not have. */
const withoutOuterMarks = (query: string) =>
  hasHanzi(query)
    ? query.replaceAll(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    : query

/** Entries for the text. If none of them is the text itself, also its words. Null if it failed. */
export async function findInDictionary(query: string): Promise<Found | null> {
  const text = withoutOuterMarks(query)
  const found = await LocalDictionaryApi.find(text)
  if (!found) return null
  const { results } = found
  const isEntry = (phrase: Phrase) => essence(phrase.charText) === essence(text)
  if (results.some(isEntry) || !isSplittable(text))
    return { ...found, words: [] }

  // most sayings of two halves are in the dictionary without their comma
  if (essence(text) !== text) {
    const sayings = await LocalDictionaryApi.search(essence(text))
    if (sayings?.some(isEntry)) return { results: sayings, words: [] }
  }

  const read = await ReaderApi.read(text)
  if (!read) return results.length ? { results, words: [] } : null
  const byId = new Map(read.words.map((word) => [word.id, word]))
  const words = read.tokens.flatMap((token) => wordOf(token, byId, {}) ?? [])
  return { results, words: withoutKnown(words, results) }
}

/** Longer texts are for the reader. */
const isSplittable = (text: string) =>
  mayBeText(text) && text.length <= SENTENCE_LIMITS.sentence

/** The dictionary words of a text that AI is asked about; none if it is an entry. */
export const findWords = async (query: string): Promise<Phrase[]> =>
  isSplittable(query) ? ((await findInDictionary(query))?.words ?? []) : []

/** Each word once, and none that is a result already. */
export function withoutKnown(words: Phrase[], results: Phrase[]): Phrase[] {
  const seen = new Set(results.map(({ key }) => key))
  return words.filter(({ key }) => !seen.has(key) && seen.add(key))
}
