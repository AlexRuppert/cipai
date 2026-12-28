import { ReaderApi } from '@/lib/api/reader'
import {
  findInDictionary,
  findWords,
  withoutKnown,
  type Found,
} from '@/lib/search/dictionary-search'
import { lookupDictionary } from '@/lib/llm/dictionaryLookup'
import { MAX_WORD_LENGTH } from '@/lib/reader/reading'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'

export const SearchModeArray = ['dict', 'ai'] as const
export type SearchMode = (typeof SearchModeArray)[number]

/** The AI does not know which of its answers are in the user's library. */
async function markOwned(
  phrases: PhraseDto.Output.Get[],
): Promise<PhraseDto.Output.Get[]> {
  const texts = phrases
    .map(({ charText }) => charText)
    .filter((text) => text && text.length <= MAX_WORD_LENGTH)
  if (!texts.length) return phrases
  const found = await ReaderApi.findListed(texts)
  if (!found) return phrases
  const owned = new Set(
    found.words.filter((w) => w.hasFlashcards).map(({ key }) => key),
  )
  return phrases.map((phrase) => ({
    ...phrase,
    hasFlashcards: owned.has(phrase.key),
  }))
}

/** The same results after the library or an entry changed, without asking AI again. */
export async function searchAgain(
  query: string,
  mode: SearchMode,
  { results, words }: Found,
): Promise<Found | null> {
  if (mode === 'dict') return findInDictionary(query)
  const marked = await markOwned([...results, ...words])
  return {
    results: marked.slice(0, results.length),
    words: marked.slice(results.length),
  }
}

/** Null if the search failed and the user has already been told. */
export async function search(
  query: string,
  mode: SearchMode,
  /** Gets the words of a sentence from the dictionary, long before the answer of AI. */
  onWords: (words: Found['words']) => void,
): Promise<Found | null> {
  if (mode === 'dict') return findInDictionary(query)
  const finding = findWords(query).then((words) => {
    onWords(words)
    return words
  })
  const results = await markOwned(await lookupDictionary([query]))
  return { results, words: withoutKnown(await finding, results) }
}
