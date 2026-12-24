import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { ReaderApi } from '@/lib/api/reader'
import { lookupDictionary } from '@/lib/llm/dictionaryLookup'
import { MAX_WORD_LENGTH } from '@/lib/transfer/word-list'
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
  const owned = new Set(
    found?.words.filter((w) => w.hasFlashcards).map(({ key }) => key),
  )
  return phrases.map((phrase) =>
    owned.has(phrase.key) ? { ...phrase, hasFlashcards: true } : phrase,
  )
}

/** Null if the search failed and the user has already been told. */
export async function search(
  query: string,
  mode: SearchMode,
): Promise<PhraseDto.Output.Get[] | null> {
  return mode === 'ai'
    ? await markOwned(await lookupDictionary([query]))
    : await LocalDictionaryApi.search(query)
}
