import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import { invoke } from './ai'
import { maxTokensOf, parseSentence, sentenceInput } from './parseSentence'

/** Of the user, it sends nothing but the sentence. */
export async function explainSentence(
  sentence: string,
): Promise<SentenceExplanation> {
  const response = await invoke(
    'explainSentence',
    JSON.stringify(sentenceInput(sentence)),
    maxTokensOf(sentence),
  )
  return parseSentence(response, sentence)
}
