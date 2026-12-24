import { MAX_TEXT_LENGTH } from '@/lib/reader/reading'
import { t, type Static } from 'elysia'
import { PhraseDto } from '../dictionary/phrases/phrases.schema'

const word = t.Composite([
  PhraseDto.output.get,
  t.Object({
    /** How well the user can read it, as in `LEVEL_NAMES`; null without a flashcard. */
    level: t.Nullable(t.Integer()),
    /** The user said that they know it. */
    isKnown: t.Boolean(),
  }),
])

export const ReaderDto = {
  input: {
    text: t.Object({
      text: t.String({ minLength: 1, maxLength: MAX_TEXT_LENGTH }),
    }),
    known: t.Object({
      phraseIds: t.Array(t.Integer(), { minItems: 1, maxItems: 2000 }),
      isKnown: t.Boolean(),
    }),
  },
  output: t.Object({
    /** The whole text in pieces; see `TextToken`. */
    tokens: t.Array(
      t.Object({
        text: t.String(),
        wordIds: t.Optional(t.Array(t.Integer())),
        pinyinText: t.Optional(t.String()),
      }),
    ),
    words: t.Array(word),
  }),
} as const

export namespace ReaderDto {
  export type Output = Static<typeof ReaderDto.output>
  export type Word = Static<typeof word>
}
