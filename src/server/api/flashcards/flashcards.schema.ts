import { MAX_AGE_SECONDS } from '@/lib/flashcard/unsent-answers'
import { SKILL_NAMES } from '@/lib/flashcard/directions'
import { HSK_LEVELS } from '@/lib/dictionary/hsk'
import { SORTS, TURNED_OFF } from '@/lib/flashcard/filter'
import { MAX_NOTE_LENGTH } from '@/lib/flashcard/notes'
import { MAX_INTRODUCED } from '@/lib/flashcard/review'
import { MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
import { RoundSources } from '@/lib/mixed-practice/wishes'
import { MAX_WISHED_TAGS } from '@/lib/reader/text-wishes'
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
  hskEstimated: t.Optional(t.Boolean()),
  oftenForgotten: t.Optional(t.Boolean()),
  hard: t.Optional(t.Boolean()),
  ai: t.Optional(t.Boolean()),
  turnedOff: t.Optional(oneOf(TURNED_OFF)),
}

/** The words that the user selected. */
const ids = t.Array(t.Integer(), { minItems: 1 })

/** Words that fit, and with `ids` only those among them. */
const cards = { ...cardsQuery, ids: t.Optional(ids) }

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
    cards: t.Object(cards),
    idsQuery: t.Object({
      ...cardsQuery,
      /** Only those that a scheduled view for so many days has. */
      dueInDays: t.Optional(t.Number({ minimum: 0 })),
    }),
    many: t.Object({ ids }),
    /** As many new words as a long session starts, and some more. */
    introductions: t.Object({
      ids: t.Array(t.Integer(), { minItems: 1, maxItems: MAX_INTRODUCED }),
      /** Asks about characters that the user has met, too. */
      isPractice: t.Optional(t.Boolean()),
    }),
    skillsOfMany: t.Object({ ids, skills: skillsOn }),
    tagOfMany: t.Object({ ids, tagId: t.Integer(), isOn: t.Boolean() }),
    listOfMany: t.Object({ ids, listId: t.Integer(), isOn: t.Boolean() }),
    scheduledQuery: t.Object({
      ...cardsQuery,
      dueInDays: t.Optional(t.Number({ minimum: 0 })),
      /** Only a review shows them, and they take long to calculate. */
      intervals: t.Optional(t.Boolean()),
      ...pageQuery,
    }),
    export: t.Object({ ...cards, sort: t.Optional(oneOf(SORTS)) }),
    practiceQuery: t.Object({
      ...cardsQuery,
      ...pageQuery,
      /** Most forgotten first by default. */
      sort: t.Optional(oneOf(SORTS)),
    }),
    wellKnownQuery: t.Object(cardsQuery),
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

const counts = t.Array(t.Object({ id: t.Integer(), words: t.Integer() }))
/** What the selected words have in common, and what they could lose. */
export const SelectionDto = t.Object({
  total: t.Integer(),
  /** Reviewed at least once. */
  withProgress: t.Integer(),
  withNote: t.Integer(),
  excluded: t.Integer(),
  /** The first few, to recognize the selection. */
  examples: t.Array(t.String()),
  /** Only tags and lists that at least one of them has. A section does not count for its list. */
  tags: counts,
  lists: counts,
})
export type SelectionDto = Static<typeof SelectionDto>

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
/** Words to ask before they are due, each with the skill to ask. */
export const WellKnownDto = t.Array(
  t.Object({ skill: oneOf(SKILL_NAMES), flashcard: FlashcardDto.output.get }),
)
const introducedWord = t.Object({
  charText: t.String(),
  pinyinText: t.String(),
  definitions: t.Array(t.String()),
})
/** What helps to get to know new words before they are asked for the first time, and to practice older ones. */
export const IntroductionsDto = t.Array(
  t.Object({
    /** Of the flashcard. */
    id: t.Integer(),
    /** Three other words with another meaning and sound, or none. */
    wrongWords: t.Array(introducedWord),
    /** Words that the user has met, with a character of this one in the same reading. */
    related: t.Array(introducedWord),
    /** The user has met every character, so the meaning can be guessed. */
    isGuessable: t.Boolean(),
    /** Those that are in no word the user has met, or in practice any; at most two. */
    characters: t.Array(
      t.Object({
        char: t.String(),
        pinyin: t.String(),
        parts: t.Array(t.Object({ char: t.String(), definition: t.String() })),
        /** What each part does in the character. Others than `parts` if these do not show it. */
        roles: t.Array(
          t.Object({
            char: t.String(),
            role: t.Nullable(oneOf(['meaning', 'sound'])),
            /** Only of a part that hints at the sound. */
            pinyin: t.Nullable(t.String()),
            definition: t.String(),
          }),
        ),
        /** Characters that the user has met, with the same part in the same role. */
        relatives: t.Nullable(
          t.Object({
            role: oneOf(['meaning', 'sound']),
            part: t.String(),
            characters: t.Array(
              t.Object({ char: t.String(), pinyin: t.String() }),
            ),
          }),
        ),
        /** Empty if the character cannot be put together from its parts. */
        wrongParts: t.Array(t.String()),
        /** Three characters that look alike and are wrong in this word, or none. */
        lookalikes: t.Array(t.String()),
      }),
    ),
  }),
)
const describedWord = t.Object({
  word: t.String(),
  pinyin: t.String(),
  meaning: t.String(),
})
/** Which words a round of mixed practice is about. */
export const MixedPracticeInput = t.Object({
  source: oneOf(RoundSources),
  tagIds: t.Array(t.Integer(), { maxItems: MAX_WISHED_TAGS }),
})
export type MixedPracticeInput = Static<typeof MixedPracticeInput>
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
    export type Introductions = Static<typeof FlashcardDto.input.introductions>
    export type PracticeQuery = Static<typeof FlashcardDto.input.practiceQuery>
    export type WellKnownQuery = Static<
      typeof FlashcardDto.input.wellKnownQuery
    >
    export type TagOfMany = Static<typeof FlashcardDto.input.tagOfMany>
    export type ListOfMany = Static<typeof FlashcardDto.input.listOfMany>
    export type Cards = Static<typeof FlashcardDto.input.cards>
    export type IdsQuery = Static<typeof FlashcardDto.input.idsQuery>
    export type Export = Static<typeof FlashcardDto.input.export>
    export type Query = Static<typeof FlashcardDto.input.query>
  }

  export namespace Output {
    export type Get = Static<typeof FlashcardDto.output.get>
    export type Page = Static<typeof FlashcardPageDto>
    export type PracticePage = Static<typeof PracticePageDto>
    export type WellKnown = Static<typeof WellKnownDto>
    export type Introductions = Static<typeof IntroductionsDto>
    export type ScheduledPage = Static<typeof ScheduledPageDto>
  }
}
