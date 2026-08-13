import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { lookupDictionary } from '@/lib/llm/dictionaryLookup'
import type { PhrasesGetResult } from '@/server/api/dictionary/phrases/phrases.schema'

export const SearchModeArray = ['dict', 'ai'] as const
export type SearchMode = (typeof SearchModeArray)[number]

export async function search(searchQuery: string, searchMode: SearchMode) {
  let searchResults: PhrasesGetResult[] = []
  if (searchMode === 'ai') {
    // AI search mode

    const lookupResults = await lookupDictionary([searchQuery])
    if (!lookupResults?.[0]) {
      console.error(
        'Error parsing LLM dictionary lookup result:',
        lookupResults,
      )
    }

    searchResults = lookupResults
  } else if (searchMode === 'dict') {
    // Dictionary search mode

    searchResults = await LocalDictionaryApi.search(searchQuery)
  }

  return searchResults
}
