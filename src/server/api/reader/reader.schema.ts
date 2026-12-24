import { MAX_TEXT_LENGTH, MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
import { MAX_TITLE_LENGTH } from '@/lib/reader/saved-text'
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
      title: t.Optional(t.String({ maxLength: MAX_TITLE_LENGTH })),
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
    /** Null if the user gave none. */
    title: t.Nullable(t.String()),
    content: t.String(),
    /** Null for texts from before this was stored. */
    createdAt: t.Nullable(t.Date()),
    updatedAt: t.Date(),
    /** A syllable for each UTF-16 unit of the content, joined by spaces. */
    pinyin: t.String(),
    /** As in `levelOfText`. */
    level: t.Nullable(t.Integer()),
    /** Running words, by how well the user knows them. */
    amounts: t.Object({
      known: t.Integer(),
      learning: t.Integer(),
      new: t.Integer(),
    }),
  }),
} as const

export namespace ReaderDto {
  export type Content = Static<typeof ReaderDto.input.content>
  export type Output = Static<typeof ReaderDto.output>
  export type Found = Static<typeof ReaderDto.found>
  export type Levels = Static<typeof ReaderDto.levels>
  export type SavedText = Static<typeof ReaderDto.savedText>
  export type Word = Static<typeof word>
}
