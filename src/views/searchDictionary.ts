import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { createPhraseFromLlm } from '@/lib/dictionary/phrase'
import { createWordFromLlm } from '@/lib/dictionary/word'
import {
  lookupDictionary,
  type LlmDictionaryEntry,
} from '@/lib/llm/dictionaryLookup'
import type { PhrasesGetResult } from '@/server/api/dictionary/phrases/phrases.schema'

export const SearchModeArray = ['dict', 'ai'] as const
export type SearchMode = (typeof SearchModeArray)[number]

export async function search(searchQuery: string, searchMode: SearchMode) {
  let searchResults: PhrasesGetResult[] = []
  /*if (searchMode === 'ai') {
    // AI search mode

    const lookupResult = await lookupDictionary([searchQuery])
    if (!lookupResult?.[0]?.entries) {
      console.error('Error parsing LLM dictionary lookup result:', lookupResult)
    }
    const llmResults = lookupResult?.[0]?.entries ?? []

    searchResults = llmResults.map((entry) => {
      if (entry.pos === 'phrase') {
        return createPhraseFromLlm(entry as unknown as LlmDictionaryEntry)
      } else {
        return createWordFromLlm(entry as unknown as LlmDictionaryEntry)
      }
    })
  } else*/ if (searchMode === 'dict') {
    // Dictionary search mode

    searchResults = await LocalDictionaryApi.search(searchQuery)
  }

  return searchResults
}
