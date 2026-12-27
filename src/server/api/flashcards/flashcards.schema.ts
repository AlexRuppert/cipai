import { MAX_AGE_SECONDS } from '@/lib/flashcard/unsent-answers'
import { SKILL_NAMES } from '@/lib/flashcard/directions'
import { HSK_LEVELS, SORTS, TURNED_OFF } from '@/lib/flashcard/filter'
import { MAX_NOTE_LENGTH } from '@/lib/flashcard/notes'
import { MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
import { LEVEL_NAMES } from '@/lib/flashcard/knowledge'
import { flashcardsTable } from '@/server/db/schema'
import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { t, type Static } from 'elysia'
import { PhraseDto } from '../dictionary/phrases/phrases.schema'
import { TagDto } from '../tags/tags.schema'
import { FlashcardDirectionsDto } from '../fsrs/fsrs.schema'
import { oneOf, skillsOn } from '../schema'
import { WordListDto } from '../word-lists/word-lists.schema'

const pageQuery = {
  offset: t.Optional(t.Integer({ minimum: 0 })),
  limit: t.Optional(t.Integer({ minimum: 1 })),
}

/** The text search and `CardFilter`, for every request that chooses cards. */
const cardsQuery = {
  phraseQuery: t.Optional(t.String()),
  tagIds: t.Optional(t.Array(t.Integer())),
  allTags: t.Optional(t.Boolean()),
  untagged: t.Optional(t.Boolean()),
  listIds: t.Optional(t.Array(t.Integer())),
  skill: t.Optional(oneOf(SKILL_NAMES)),
  levels: t.Optional(
    t.Array(t.Integer({ minimum: 0, maximum: LEVEL_NAMES.length - 1 })),
  ),
  hsk: t.Optional(
    t.Array(t.Integer({ minimum: 1, maximum: HSK_LEVELS.length })),
  ),
  oftenForgotten: t.Optional(t.Boolean()),
  ai: t.Optional(t.Boolean()),
  turnedOff: t.Optional(oneOf(TURNED_OFF)),
}

const flashcardRow = {
  create: createInsertSchema(flashcardsTable),
  update: createUpdateSchema(flashcardsTable),
  select: createSelectSchema(flashcardsTable),
} as const

export const FlashcardDto = {
  row: flashcardRow,

  input: {
    post: t.Object({
      phraseId: t.Number(),
      tagNames: t.Optional(t.Array(t.String())),
      /** Instead of those for new words. A word already in the library keeps its own. */
      skills: t.Optional(skillsOn),
    }),
    postMany: t.Object({
      phraseIds: t.Array(t.Integer(), {
        minItems: 1,
        maxItems: MAX_WORDS_AT_ONCE,
      }),
      tagNames: t.Optional(t.Array(t.String())),
    }),
    put: t.Object({
      tagNames: t.Array(t.String()),
    }),
    tags: t.Object({
      tagIds: t.Array(t.Number()),
    }),
    review: t.Object({
      ratings: t.Array(FlashcardDirectionsDto.input.review, { minItems: 1 }),
      /** For an answer that could not be sent at once. */
      secondsAgo: t.Optional(
        t.Number({ minimum: 0, maximum: MAX_AGE_SECONDS }),
      ),
    }),
    undo: t.Object({
      answers: t.Array(FlashcardDirectionsDto.input.undo, { minItems: 1 }),
    }),
    note: t.Object({
      note: t.Nullable(t.String({ maxLength: MAX_NOTE_LENGTH })),
      /** The note that the user saw, which must still be the current one. */
      before: t.Nullable(t.String()),
    }),
    skills: t.Object({ skills: skillsOn }),
    skillsOfMany: t.Object({ skills: skillsOn, cards: t.Object(cardsQuery) }),
    scheduledQuery: t.Object({
      ...cardsQuery,
      dueInDays: t.Optional(t.Number({ minimum: 0 })),
      /** Only a review shows them, and they take long to calculate. */
      intervals: t.Optional(t.Boolean()),
      ...pageQuery,
    }),
    exportQuery: t.Object({ ...cardsQuery, sort: t.Optional(oneOf(SORTS)) }),
    taggingQuery: t.Object(cardsQuery),
    practiceQuery: t.Object({ ...cardsQuery, ...pageQuery }),
    query: t.Object({
      ...pageQuery,
      ...cardsQuery,
      sort: t.Optional(oneOf(SORTS)),
    }),
  },
  output: {
    get: t.Composite([
      t.Omit(flashcardRow.select, ['userId', 'phraseId']),
      t.Object({
        phrase: PhraseDto.output.get,
        tags: t.Array(TagDto.output.get),
        /** The word lists and sections that it is in. */
        lists: t.Array(WordListDto.output.named),
        directions: t.Array(FlashcardDirectionsDto.output.get),
      }),
    ]),
  },
} as const

const flashcardPage = t.Object({
  items: t.Array(FlashcardDto.output.get),
  /** All matching cards, not only those in `items`. */
  total: t.Number(),
  /** How many of them have something due now; only counted with a text or filter. */
  due: t.Optional(t.Number()),
  /** How many words of the whole library are excluded from review. */
  excluded: t.Optional(t.Number()),
})
export const FlashcardPageDto = flashcardPage
export const ScheduledPageDto = t.Composite([
  flashcardPage,
  t.Object({
    /** The server's time, to tell what is due if the clock of the device differs. */
    now: t.Date(),
    /** The last answer to any word of the user. */
    lastAnswer: t.Nullable(t.Date()),
  }),
])
export const PracticePageDto = t.Object({
  items: t.Array(
    t.Composite([
      FlashcardDto.output.get,
      t.Object({
        /** Words of the user that are easily mixed up with this one. */
        similar: t.Array(
          t.Object({
            id: t.Number(),
            charText: t.String(),
            pinyinText: t.String(),
            definitions: t.Array(t.String()),
          }),
        ),
      }),
    ]),
  ),
  total: t.Number(),
})
const describedWord = t.Object({
  word: t.String(),
  pinyin: t.String(),
  meaning: t.String(),
})
/** From what AI writes a round of mixed practice. */
export const MixedPracticeDto = t.Object({
  /** How many words the user knows, of which `known` is a sample. */
  knownWords: t.Integer(),
  knownCharacters: t.Integer(),
  known: t.Array(t.String()),
  /** What the round is about; fewer than wanted if there are no more. */
  words: t.Array(describedWord),
  /** A word that is easily mixed up with the first one. */
  similar: t.Optional(describedWord),
})
export type MixedPracticeDto = Static<typeof MixedPracticeDto>
export namespace FlashcardDto {
  export namespace Row {
    export type Create = Static<typeof FlashcardDto.row.create>
    export type Update = Static<typeof FlashcardDto.row.update>
    export type Select = Static<typeof FlashcardDto.row.select>
  }
  export namespace Input {
    export type Post = Static<typeof FlashcardDto.input.post>
    export type PostMany = Static<typeof FlashcardDto.input.postMany>
    export type Put = Static<typeof FlashcardDto.input.put>
    export type Tags = Static<typeof FlashcardDto.input.tags>
    export type Note = Static<typeof FlashcardDto.input.note>
    export type ScheduledQuery = Static<
      typeof FlashcardDto.input.scheduledQuery
    >
    export type PracticeQuery = Static<typeof FlashcardDto.input.practiceQuery>
    export type TaggingQuery = Static<typeof FlashcardDto.input.taggingQuery>
    export type ExportQuery = Static<typeof FlashcardDto.input.exportQuery>
    export type Query = Static<typeof FlashcardDto.input.query>
  }

  export namespace Output {
    export type Get = Static<typeof FlashcardDto.output.get>
    export type Page = Static<typeof FlashcardPageDto>
    export type PracticePage = Static<typeof PracticePageDto>
    export type ScheduledPage = Static<typeof ScheduledPageDto>
  }
}
