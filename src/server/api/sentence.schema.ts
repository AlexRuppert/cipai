import { SENTENCE_LIMITS } from '@/lib/reader/sentence-explanation'
import { t } from 'elysia'

const aiText = t.String({ minLength: 1, maxLength: SENTENCE_LIMITS.text })
export const sentence = t.String({
  pattern: '\\S',
  maxLength: SENTENCE_LIMITS.sentence,
})
/** What AI says about a sentence. */
export const sentenceExplanation = t.Object({
  translation: aiText,
  parts: t.Optional(
    t.Array(t.Object({ text: aiText, meaning: aiText }), {
      maxItems: SENTENCE_LIMITS.parts,
    }),
  ),
  grammar: t.Optional(
    t.Array(
      t.Object({
        pattern: aiText,
        explanation: aiText,
        point: t.Optional(
          t.String({ minLength: 1, maxLength: SENTENCE_LIMITS.point }),
        ),
      }),
      { maxItems: SENTENCE_LIMITS.grammar },
    ),
  ),
  words: t.Optional(
    t.Array(t.Object({ word: aiText, meaning: aiText }), {
      maxItems: SENTENCE_LIMITS.words,
    }),
  ),
})
