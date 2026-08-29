import {
  customType,
  index,
  integer,
  primaryKey,
  snakeCase,
  text,
  uniqueIndex,
  real,
  unique,
} from 'drizzle-orm/sqlite-core'

import { user } from './auth-schema'
export * from './auth-schema'

const timestamp = customType<{
  data: Date
  driverData: string
}>({
  dataType() {
    return 'datetime'
  },
  toDriver(value: Date): string {
    return value.toISOString()
  },
  fromDriver(value: string): Date {
    return new Date(value)
  },
})

/***
 * Characters
 */
export const charactersTable = snakeCase.table(
  'characters',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    key: text().notNull(),
    char: text().notNull(),
    trad: text().notNull(),
    pinyin: text().notNull(),
    hsk: integer().notNull().default(999999),
    rank: integer().notNull().default(999999),
    definitions: text({ mode: 'json' }).$type<string[]>().notNull(),
  },
  (table) => [
    uniqueIndex('characters_key_idx').on(table.key),
    index('characters_char_idx').on(table.char),
    index('characters_pinyin_idx').on(table.pinyin),
  ],
)

export const CharacterComponentTypeEnum = [
  'meaning',
  'sound',
  'iconic',
  'simplified',
  'deleted',
  'unknown',
] as const

export type CharacterComponentType = (typeof CharacterComponentTypeEnum)[number]
export const charactersToCharacterComponentsTable = snakeCase.table(
  'character_to_character_components',
  {
    characterId: integer()
      .notNull()
      .references(() => charactersTable.id, { onDelete: 'cascade' }),
    componentId: integer()
      .notNull()
      .references(() => characterComponentsTable.id, { onDelete: 'cascade' }),
    type: text().$type<CharacterComponentType>().notNull(), // 'meaning' | 'sound' | 'iconic' | 'simplified' | 'deleted' | 'unknown'
  },
  (table) => [
    primaryKey({
      name: 'character_to_character_components_pk',
      columns: [table.characterId, table.componentId],
    }),
  ],
)

export const characterComponentsTable = snakeCase.table(
  'character_components',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    key: text().notNull(),
    char: text().notNull(),
    pinyin: text().notNull(),
    notes: text().notNull(),
    definition: text().notNull(),
  },
  (table) => [uniqueIndex('character_components_key_idx').on(table.key)],
)

/***
 * Phrases
 */
export const PhrasesTypeEnum = ['phrase', 'word'] as const
export type PhrasesType = (typeof PhrasesTypeEnum)[number]

export const SegmentsTypeEnum = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'preposition',
  'conjunction',
  'particle',
  'measure word',
  'interjection',
  'numeral',
  'idiom',
  'phrase',
  'unknown',
] as const
export type SegmentsType = (typeof SegmentsTypeEnum)[number]

export const phrasesTable = snakeCase.table(
  'phrases',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    type: text({ enum: PhrasesTypeEnum }).notNull().default('word'),
    key: text().notNull(),
    source: text().notNull().default('CC-CEDICT'),
    charText: text().notNull(),
    pinyinText: text().notNull(),
    pinyinTextNoTones: text().notNull(),
    hsk: integer().notNull().default(999999),
    rank: integer().notNull().default(999999),
    definitions: text({ mode: 'json' }).$type<string[]>().notNull().default([]),
    measureWord: text(),
    exampleCharText: text(),
    examplePinyinText: text(),
    exampleTranslation: text(),
  },
  (table) => [
    uniqueIndex('phrases_key_idx').on(table.key),
    index('phrases_char_text_idx').on(table.charText),
    index('phrases_pinyin_text_idx').on(table.pinyinText),
    index('phrases_pinyin_text_no_tones_idx').on(table.pinyinTextNoTones),
  ],
)

export const phrasesToSegmentsTable = snakeCase.table(
  'phrases_to_segments',
  {
    phraseId: integer()
      .notNull()
      .references(() => phrasesTable.id, { onDelete: 'cascade' }),
    segmentId: integer()
      .notNull()
      .references(() => phrasesTable.id, { onDelete: 'cascade' }),

    order: integer().notNull(),
    pos: text({ enum: SegmentsTypeEnum }).notNull().default('unknown'),
  },
  (table) => [
    primaryKey({
      name: 'phrases_to_segments_pk',
      columns: [table.phraseId, table.segmentId, table.order],
    }),
  ],
)

export const flashcardsTable = snakeCase.table(
  'flashcards',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    phraseId: integer()
      .notNull()
      .references(() => phrasesTable.id, { onDelete: 'cascade' }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),

    createdAt: timestamp().notNull(),
    updatedAt: timestamp().notNull(),
  },
  (t) => [unique().on(t.userId, t.phraseId)],
)
export const CardDirectionEnum = [
  'hanzi_to_meaning',
  'hanzi_to_pinyin',
  'meaning_to_hanzi',
  'meaning_to_pinyin',
  'pinyin_to_meaning',
] as const
export type CardDirection = (typeof CardDirectionEnum)[number]
export const FsrsStateEnum = [
  'new',
  'learning',
  'reviewing',
  'relearning',
] as const
export type FsrsState = (typeof FsrsStateEnum)[number]

export const flashcardDirectionsTable = snakeCase.table(
  'flashcard_directions',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    flashcardId: integer()
      .notNull()
      .references(() => flashcardsTable.id, { onDelete: 'cascade' }),
    direction: text({ enum: CardDirectionEnum }).notNull(),
    isActive: integer({ mode: 'boolean' }).notNull().default(true),
    due: timestamp().notNull(),
    stability: real().notNull(),
    difficulty: real().notNull(),

    scheduledDays: integer().notNull(),
    learningSteps: integer().notNull(),
    reps: integer().notNull(),
    lapses: integer().notNull(),
    state: text({ enum: FsrsStateEnum }).notNull().default('new'),
    lastReview: timestamp(),
  },
  (t) => [
    unique().on(t.flashcardId, t.direction),
    index('fsrs_state_due_idx').on(t.due),
  ],
)

export const FsrsRatingEnum = ['again', 'hard', 'good', 'easy'] as const
export type FsrsRating = (typeof FsrsRatingEnum)[number]
export const flashcardReviewLogsTable = snakeCase.table(
  'flashcard_review_logs',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    flashcardDirectionId: integer()
      .notNull()
      .references(() => flashcardDirectionsTable.id, { onDelete: 'cascade' }),

    rating: text({
      enum: FsrsRatingEnum,
    }).notNull(),

    reviewedAt: timestamp().notNull(),
    elapsedDays: integer().notNull(),
    scheduledDays: integer().notNull(),
    state: text({ enum: FsrsStateEnum }).notNull(),
    stateAfter: text({ enum: FsrsStateEnum }).notNull(),
  },
)

export const flashcardsToTagsTable = snakeCase.table(
  'flashcards_to_tags',
  {
    flashcardId: integer()
      .notNull()
      .references(() => flashcardsTable.id, { onDelete: 'cascade' }),
    tagId: integer()
      .notNull()
      .references(() => tagsTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({
      name: 'flashcards_to_tags_pk',
      columns: [table.flashcardId, table.tagId],
    }),
  ],
)

export const tagsTable = snakeCase.table(
  'tags',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    color: text().notNull().default('#000000'),
    emoji: text(),
  },
  (table) => [
    index('tags_user_id_idx').on(table.userId),
    uniqueIndex('tags_user_id_name_idx').on(table.userId, table.name),
  ],
)
