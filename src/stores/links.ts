import { pushWithQueryParams } from '@/lib/query-params'
import { comparedWords } from './comparison'
import { openGrammarPoint } from './grammar'

/** The sheets of App.svelte would stay open above another screen. */
function closeSheets() {
  comparedWords.value = null
  openGrammarPoint.value = null
}

/** Searches for a text from any screen. */
export function searchInDictionary(text: string) {
  closeSheets()
  pushWithQueryParams('/search', { q: text })
}

/** Opens the settings where the key for AI is. */
export function openAiKey() {
  closeSheets()
  pushWithQueryParams('/settings', { at: 'ai-key' })
}

/** Opens the settings where the voices are. */
export function openVoiceSettings() {
  closeSheets()
  pushWithQueryParams('/settings', { at: 'voice' })
}
