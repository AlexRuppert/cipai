import { SENTENCE_LIMITS } from '@/lib/reader/sentence-explanation'
import { HELP_LIMITS } from '@/lib/reader/text-help'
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
        at: t.Optional(t.Array(aiText, { maxItems: SENTENCE_LIMITS.places })),
      }),
      { maxItems: SENTENCE_LIMITS.grammar },
    ),
  ),
  words: t.Optional(
    t.Array(t.Object({ word: aiText, meaning: aiText }), {
      maxItems: SENTENCE_LIMITS.words,
    }),
  ),
  note: t.Optional(aiText),
  simple: t.Optional(aiText),
  readings: t.Optional(
    t.Array(t.Object({ word: aiText, pinyin: aiText }), {
      maxItems: SENTENCE_LIMITS.readings,
    }),
  ),
})

export const explainedSentence = t.Object({
  sentence,
  explanation: sentenceExplanation,
})

/** What AI says about the words and names of a text. */
export const textHelp = t.Object({
  words: t.Array(
    t.Object({
      word: aiText,
      isKey: t.Optional(t.Boolean()),
      here: t.Optional(aiText),
      literal: t.Optional(aiText),
      frame: t.Optional(aiText),
      versus: t.Optional(t.Object({ word: aiText, difference: aiText })),
    }),
    { maxItems: HELP_LIMITS.words },
  ),
  names: t.Optional(
    t.Array(t.Object({ name: aiText, who: aiText }), {
      maxItems: HELP_LIMITS.names,
    }),
  ),
})
