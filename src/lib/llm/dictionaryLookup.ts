import { invoke } from './ai'
import { systemPrompts } from './systemPrompts'

interface Example {
  sentence: string
  pinyinToneNumbersText: string
  translation: string
}
export type LlmPosValues =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'particle'
  | 'measure word'
  | 'interjection'
  | 'numeral'
  | 'idiom'
  | 'phrase'

export interface LlmDictionaryEntrySegment {
  charText: string
  pinyinToneNumbersText: string
  definitions: string[]
  measureWord?: string | null // Optional, can be null
  pos: LlmPosValues
  example?: Example
}

export interface LlmDictionaryEntry extends LlmDictionaryEntrySegment {
  segments?: LlmDictionaryEntrySegment[] // Optional, only for multi-character entries
}

export interface LlmDictionaryResult {
  input: string
  entries: LlmDictionaryEntry[]
}

export async function lookupDictionary(
  query: string[],
): Promise<LlmDictionaryResult[]> {
  const systemPrompt = systemPrompts.lookupDictionary
  const result = await invoke(systemPrompt, JSON.stringify(query))
  if (!Array.isArray(result)) {
    return [result]
  }
  return result
}
