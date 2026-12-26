import {
  SENTENCE_LIMITS,
  type SentenceExplanation,
} from '@/lib/reader/sentence-explanation'
import { isRecord, isText, unexpectedFormat } from './checks'

const isUsable = (value: unknown): value is string =>
  isText(value) && value.length <= SENTENCE_LIMITS.text

const itemsOf = (value: unknown) =>
  Array.isArray(value) ? value.filter(isRecord) : []

/** Drops what is unusable. Without a translation, the answer is useless. */
export function parseSentence(
  response: unknown,
  sentence: string,
): SentenceExplanation {
  if (!isRecord(response) || !isUsable(response.translation))
    throw unexpectedFormat()
  const grammar = itemsOf(response.grammar)
    .flatMap(({ pattern, explanation }) =>
      isUsable(pattern) && isUsable(explanation)
        ? [{ pattern: pattern.trim(), explanation: explanation.trim() }]
        : [],
    )
    .slice(0, SENTENCE_LIMITS.grammar)
  const words = itemsOf(response.words)
    .flatMap(({ word, meaning }) =>
      isUsable(word) && isUsable(meaning) && sentence.includes(word.trim())
        ? [{ word: word.trim(), meaning: meaning.trim() }]
        : [],
    )
    .slice(0, SENTENCE_LIMITS.words)
  return {
    translation: response.translation.trim(),
    ...(grammar.length > 0 && { grammar }),
    ...(words.length > 0 && { words }),
  }
}
