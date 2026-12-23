import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { lookupDictionary } from '@/lib/llm/dictionaryLookup'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'

export const SearchModeArray = ['dict', 'ai'] as const
export type SearchMode = (typeof SearchModeArray)[number]

/** Null if the search failed and the user has already been told. */
export async function search(
  query: string,
  mode: SearchMode,
): Promise<PhraseDto.Output.Get[] | null> {
  return mode === 'ai'
    ? await lookupDictionary([query])
    : await LocalDictionaryApi.search(query)
}
