import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import { invoke } from './ai'
import { parseSentence } from './parseSentence'
import { systemPrompts } from './systemPrompts'

const MAX_TOKENS = 700

/** Sends nothing but the sentence. */
export async function explainSentence(
  sentence: string,
): Promise<SentenceExplanation> {
  const response = await invoke(
    systemPrompts.explainSentence,
    JSON.stringify({ sentence }),
    MAX_TOKENS,
  )
  return parseSentence(response, sentence)
}
