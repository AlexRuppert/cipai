import {
  MAX_TEXT_LENGTH,
  MAX_WORD_LENGTH,
  MAX_WORDS_AT_ONCE,
} from '@/lib/reader/reading'
import { MAX_SAVED_TEXTS, MAX_TITLE_LENGTH } from '@/lib/reader/saved-text'
import { HELP_LIMITS } from '@/lib/reader/text-help'
import { TextOrigins } from '@/lib/reader/text-origin'
import {
  MAX_LEARNING_WORDS,
  MAX_WISHED_TAGS,
  WordSources,
} from '@/lib/reader/text-wishes'
import { t, type Static } from 'elysia'
import { PhraseDto } from '../dictionary/phrases/phrases.schema'
import { oneOf } from '../schema'
import {
  explainedSentence,
  sentence,
  sentenceExplanation,
  textHelp,
} from '../sentence.schema'

const word = t.Composite([
  PhraseDto.output.get,
  t.Object({
    /** How well the user can read it, as in `LEVEL_NAMES`; null without a flashcard. */
    level: t.Nullable(t.Integer()),
    /** The user said that they know it. */
    isKnown: t.Boolean(),
  }),
])

const explanations = t.Array(explainedSentence, {
  maxItems: HELP_LIMITS.explanations,
})

const content = {
  // something to see
  content: t.String({ pattern: '\\S', maxLength: MAX_TEXT_LENGTH }),
  title: t.Optional(t.String({ maxLength: MAX_TITLE_LENGTH })),
}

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
    content: t.Object(content),
    newText: t.Object({
      ...content,
      origin: t.Optional(oneOf(TextOrigins)),
      /** Replaces the text of the day. */
      isDaily: t.Optional(t.Boolean()),
      help: t.Optional(textHelp),
      explanations: t.Optional(explanations),
    }),
    /** Is added to what is there. */
    help: t.Object({ help: t.Optional(textHelp), explanations }),
    search: t.Object({ query: t.String({ minLength: 1, maxLength: 200 }) }),
    explanation: t.Object({
      sentence,
      /** Null deletes it. */
      explanation: t.Nullable(sentenceExplanation),
    }),
    finished: t.Object({ isFinished: t.Boolean() }),
    texts: t.Object({
      // and the text of the day
      ids: t.Array(t.Integer(), { minItems: 1, maxItems: MAX_SAVED_TEXTS + 1 }),
    }),
    material: t.Object({
      learning: t.Integer({ minimum: 0, maximum: MAX_LEARNING_WORDS }),
      source: oneOf(WordSources),
      tagIds: t.Array(t.Integer(), { maxItems: MAX_WISHED_TAGS }),
      withNewWords: t.Boolean(),
      isDaily: t.Boolean(),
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
    /** The title or how the text starts, and what follows. */
    heading: t.String(),
    excerpt: t.String(),
    origin: oneOf(TextOrigins),
    /** The text of the day, which the next one replaces. */
    isDaily: t.Boolean(),
    isFinished: t.Boolean(),
    /** Null for texts from before this was stored. */
    createdAt: t.Nullable(t.Date()),
    updatedAt: t.Date(),
    /** As in `levelOfText`. */
    level: t.Nullable(t.Integer()),
    /** Running words, by how well the user knows them. */
    amounts: t.Object({
      known: t.Integer(),
      learning: t.Integer(),
      new: t.Integer(),
    }),
  }),
  foundText: t.Object({
    id: t.Integer(),
    heading: t.String(),
    /** Around what was searched. */
    excerpt: t.String(),
  }),
  fullText: t.Object({
    title: t.Nullable(t.String()),
    content: t.String(),
    origin: oneOf(TextOrigins),
    isFinished: t.Boolean(),
  }),
  /** What AI said about it. The help is null if only sentences were explained. */
  help: t.Object({ help: t.Nullable(textHelp), explanations }),
  /** Words of the user from which AI writes a text. */
  material: t.Object({
    /** Whether another text can be saved. */
    hasRoom: t.Boolean(),
    /** How many words the user knows, of which `known` is a sample. */
    knownWords: t.Integer(),
    knownCharacters: t.Integer(),
    known: t.Array(t.String()),
    learning: t.Array(
      t.Object({
        word: t.String(),
        pinyin: t.String(),
        meaning: t.String(),
      }),
    ),
    /** New words that would be useful. */
    hints: t.Array(t.String()),
  }),
} as const

export namespace ReaderDto {
  export type Content = Static<typeof ReaderDto.input.content>
  export type Help = Static<typeof ReaderDto.help>
  export type HelpInput = Static<typeof ReaderDto.input.help>
  export type ExplanationInput = Static<typeof ReaderDto.input.explanation>
  export type NewText = Static<typeof ReaderDto.input.newText>
  export type MaterialInput = Static<typeof ReaderDto.input.material>
  export type Material = Static<typeof ReaderDto.material>
  export type FoundText = Static<typeof ReaderDto.foundText>
  export type FullText = Static<typeof ReaderDto.fullText>
  export type Output = Static<typeof ReaderDto.output>
  export type Found = Static<typeof ReaderDto.found>
  export type Levels = Static<typeof ReaderDto.levels>
  export type SavedText = Static<typeof ReaderDto.savedText>
  export type Word = Static<typeof word>
}
