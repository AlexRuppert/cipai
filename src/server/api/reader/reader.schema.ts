import { MAX_TEXT_LENGTH, MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
import { MAX_WORD_LENGTH } from '@/lib/transfer/word-list'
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
    words: t.Object({
      words: t.Array(t.String({ minLength: 1, maxLength: MAX_WORD_LENGTH }), {
        minItems: 1,
        maxItems: MAX_WORDS_AT_ONCE,
      }),
    }),
    content: t.Object({
      // something to see
      content: t.String({ pattern: '\\S', maxLength: MAX_TEXT_LENGTH }),
    }),
    known: t.Object({
      phraseIds: t.Array(t.Integer(), {
        minItems: 1,
        maxItems: MAX_WORDS_AT_ONCE,
      }),
      isKnown: t.Boolean(),
    }),
  },
  /** The entries for each of the asked words, in their order. */
  found: t.Object({
    ids: t.Array(t.Array(t.Integer())),
    words: t.Array(word),
  }),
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
  levels: t.Array(
    t.Object({ id: t.Integer(), level: t.Nullable(t.Integer()) }),
  ),
  savedText: t.Object({
    id: t.Integer(),
    content: t.String(),
    updatedAt: t.Date(),
  }),
} as const

export namespace ReaderDto {
  export type Output = Static<typeof ReaderDto.output>
  export type Found = Static<typeof ReaderDto.found>
  export type Levels = Static<typeof ReaderDto.levels>
  export type SavedText = Static<typeof ReaderDto.savedText>
  export type Word = Static<typeof word>
}
