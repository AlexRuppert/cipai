import { pushWithQueryParams } from '@/lib/query-params'
import { comparedWords } from './comparison'
import { openGrammarPoint } from './grammar'

/** Searches for a text from any screen. The sheets of App.svelte would stay open above the results. */
export function searchInDictionary(text: string) {
  comparedWords.value = null
  openGrammarPoint.value = null
  pushWithQueryParams('/search', { q: text })
}
