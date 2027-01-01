import type { WordFamily } from '@/lib/characters/word-family'
import type { Explanation } from '@/lib/dictionary/explanation'
import type {
  ExampleExplanation,
  SentenceExplanation,
} from '@/lib/reader/sentence-explanation'
import type { OwnSentence } from '@/lib/grammar/own-sentences'
import type { DayResult } from '@/lib/grammar/results'
import { GrammarStates } from '@/lib/grammar/states'
import type { TextHelp } from '@/lib/reader/text-help'
import { TextOrigins } from '@/lib/reader/text-origin'
import type { PairAnswer } from '@/lib/mix-ups/mix-ups'
import { TRAININGS } from '@/lib/training/trainings'
import { sql } from 'drizzle-orm'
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
  type AnySQLiteColumn,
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
    /** Written by AI and shared by everyone. Seeding must not touch it. */
    memoryAid: text(),
    /** The same for how its meaning runs through words. */
    wordFamily: text({ mode: 'json' }).$type<WordFamily>(),
  },
  (table) => [
    uniqueIndex('characters_key_idx').on(table.key),
    index('characters_char_idx').on(table.char),
    index('characters_pinyin_idx').on(table.pinyin),
    /** Lists the characters by how common they are without opening the rows. */
    index('characters_rank_idx').on(table.rank, table.char),
  ],
)

export const characterComponentsTable = snakeCase.table(
  'character_components',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    char: text().notNull(),
    pinyin: text().notNull().default(''),
    definition: text().notNull().default(''),
    decomposition: text({ mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default([]),
    allDecompositionItems: text({ mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default([]),
  },
  (table) => [uniqueIndex('character_components_char_idx').on(table.char)],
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

/** Marks entries that were seeded from the source dictionary. */
export const ORIGINAL_SOURCE = 'CC-CEDICT'
/** Marks entries that came from AI search. */
export const AI_SOURCE = 'LLM'

export const phrasesTable = snakeCase.table(
  'phrases',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    type: text({ enum: PhrasesTypeEnum }).notNull().default('word'),
    key: text().notNull(),
    source: text().notNull().default(ORIGINAL_SOURCE),
    /** Deleted while in use: hidden from search, kept for whatever uses it. */
    isRetired: integer({ mode: 'boolean' }).notNull().default(false),
    /** Changed by hand, so seeding must not overwrite it. */
    isCorrected: integer({ mode: 'boolean' }).notNull().default(false),
    charText: text().notNull(),
    pinyinText: text().notNull(),
    pinyinTextNoTones: text().notNull(),
    hsk: integer().notNull().default(999999),
    rank: integer().notNull().default(999999),
    definitions: text({ mode: 'json' }).$type<string[]>().notNull().default([]),
    /** Of the words in the syllabus and of idioms, the main one first. */
    partsOfSpeech: text({ mode: 'json' }).$type<SegmentsType[]>(),
    measureWord: text(),
    exampleCharText: text(),
    examplePinyinText: text(),
    exampleTranslation: text(),
    /** Written by AI and shared. It says nothing about the source of the entry itself. */
    explanation: text({ mode: 'json' }).$type<Explanation>(),
    /** Also by AI and shared. Outdated if its sentence is not the example any more. */
    exampleExplanation: text({ mode: 'json' }).$type<ExampleExplanation>(),
  },
  (table) => [
    uniqueIndex('phrases_key_idx').on(table.key),
    index('phrases_char_text_idx').on(table.charText),
    index('phrases_pinyin_text_idx').on(table.pinyinText),
    index('phrases_pinyin_text_no_tones_idx').on(table.pinyinTextNoTones),
    /** Everything a search for text reads, so that it never opens the rows. */
    index('phrases_search_idx').on(
      table.rank,
      table.charText,
      table.pinyinText,
      table.pinyinTextNoTones,
      table.isRetired,
    ),
    index('phrases_retired_idx')
      .on(table.id)
      .where(sql`${table.isRetired} = 1`),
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
    index('phrases_to_segments_segment_id_idx').on(table.segmentId),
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

    /** The user's own memory aid. */
    note: text(),

    createdAt: timestamp().notNull(),
    /** When the note was last changed. */
    updatedAt: timestamp().notNull(),
  },
  (t) => [
    unique().on(t.userId, t.phraseId),
    index('flashcards_phrase_id_idx').on(t.phraseId),
  ],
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
    /** Second memory value of the FSRS-7 model; 0 until the first review. */
    stabilityFast: real().notNull().default(0),
    difficulty: real().notNull(),

    // FSRS-7 schedules in fractions of a day
    scheduledDays: real().notNull(),
    learningSteps: integer().notNull(),
    reps: integer().notNull(),
    lapses: integer().notNull(),
    state: text({ enum: FsrsStateEnum }).notNull().default('new'),
    lastReview: timestamp(),
    /**
     * When an answer was last taken back or the word was reset. An answer that was given
     * earlier but arrives later must not count.
     */
    revokedAt: timestamp(),
  },
  (t) => [
    unique().on(t.flashcardId, t.direction),
    index('fsrs_state_due_idx').on(t.due),
    /** How well each word is known, for a whole library, without opening the rows. */
    index('flashcard_directions_level_idx').on(
      t.flashcardId,
      t.direction,
      t.isActive,
      t.reps,
      t.stability,
    ),
  ],
)

type Direction = typeof flashcardDirectionsTable.$inferSelect
export type Schedule = Omit<
  Direction,
  'id' | 'flashcardId' | 'direction' | 'isActive' | 'revokedAt'
>

const schedule = customType<{ data: Schedule; driverData: string }>({
  dataType: () => 'text',
  toDriver: (value) => JSON.stringify(value),
  fromDriver(value) {
    const { due, lastReview, ...rest } = JSON.parse(value)
    return {
      ...rest,
      due: new Date(due),
      lastReview: lastReview && new Date(lastReview),
    }
  },
})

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
    elapsedDays: real().notNull(),
    scheduledDays: real().notNull(),
    state: text({ enum: FsrsStateEnum }).notNull(),
    stateAfter: text({ enum: FsrsStateEnum }).notNull(),
    /** What undo restores. Missing in older rows, which cannot be undone. */
    scheduleBefore: schedule(),
  },
  (t) => [
    index('flashcard_review_logs_direction_id_idx').on(t.flashcardDirectionId),
  ],
)

/** What a user changed; everything else uses DEFAULT_USER_SETTINGS. */
export const userSettingsTable = snakeCase.table('user_settings', {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  settings: text({ mode: 'json' }).$type<Record<string, unknown>>().notNull(),
})

/**
 * Words the user said they know, which counts until they forget one. Each gets a flashcard
 * with a first review; only marks from before that have none.
 */
export const knownPhrasesTable = snakeCase.table(
  'known_phrases',
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    phraseId: integer()
      .notNull()
      .references(() => phrasesTable.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({
      name: 'known_phrases_pk',
      columns: [table.userId, table.phraseId],
    }),
    index('known_phrases_phrase_id_idx').on(table.phraseId),
  ],
)

/** Suggested words that a user does not want now; suggested again after `until`. */
export const skippedPhrasesTable = snakeCase.table(
  'skipped_phrases',
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    phraseId: integer()
      .notNull()
      .references(() => phrasesTable.id, { onDelete: 'cascade' }),
    until: timestamp().notNull(),
  },
  (table) => [
    primaryKey({
      name: 'skipped_phrases_pk',
      columns: [table.userId, table.phraseId],
    }),
    index('skipped_phrases_phrase_id_idx').on(table.phraseId),
  ],
)

/** What the user said about points of the grammar catalogue. One without a row is neither. */
export const grammarStatesTable = snakeCase.table(
  'grammar_states',
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** The id in the catalogue, which is part of the app. */
    pointId: text().notNull(),
    state: text({ enum: GrammarStates }).notNull(),
  },
  (table) => [
    primaryKey({
      name: 'grammar_states_pk',
      columns: [table.userId, table.pointId],
    }),
  ],
)

/** Sentences that AI wrote with the words of the user, to practice a point of grammar. Private. */
export const grammarSentencesTable = snakeCase.table(
  'grammar_sentences',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** The id in the catalogue, which is part of the app. */
    pointId: text().notNull(),
    /** Only the Hanzi and punctuation, so that no sentence is there twice. */
    zh: text().notNull(),
    /** With pinyin and parts, as in `GrammarPoint.marked`. */
    marked: text().notNull(),
    en: text().notNull(),
    /** For the question about a missing word; null if AI gave no usable one. */
    gap: text({ mode: 'json' }).$type<NonNullable<OwnSentence['gap']>>(),
    createdAt: timestamp().notNull(),
  },
  (table) => [
    uniqueIndex('grammar_sentences_sentence_idx').on(
      table.userId,
      table.pointId,
      table.zh,
    ),
  ],
)

/**
 * The last answers and the choices about one item of a training, such as a character or a pair
 * of tones. An item without a row was neither asked nor chosen.
 */
export const trainingItemsTable = snakeCase.table(
  'training_items',
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    training: text({ enum: TRAININGS }).notNull(),
    /**
     * The character or part of characters, the tones such as "2-4", the id of the grammar point, a measure word, a
     * confused pair such as "买|卖", or a word such as "行|hang2".
     */
    item: text().notNull(),
    /** The latest at the end. */
    answers: text({ mode: 'json' })
      .$type<boolean[] | DayResult[] | PairAnswer[]>()
      .notNull(),
    /** In the next round. */
    isSoon: integer({ mode: 'boolean' }).notNull(),
    /** In no round. */
    isLeftOut: integer({ mode: 'boolean' }).notNull(),
  },
  (table) => [
    primaryKey({
      name: 'training_items_pk',
      columns: [table.userId, table.training, table.item],
    }),
  ],
)

/** What a user keeps to read. How far they read is only on their device. */
export const readerTextsTable = snakeCase.table(
  'reader_texts',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** Null if the user gave none; the start of the content is shown then. */
    title: text(),
    content: text().notNull(),
    /**
     * One syllable for each UTF-16 unit of the content, empty for what is no Hanzi, joined by
     * spaces. Null until the text is split into words.
     */
    pinyin: text(),
    /** As in `levelOfText`; null also for a short text. */
    level: integer(),
    /** Who wrote it. A text of AI stays one when the user changes it. */
    origin: text({ enum: TextOrigins }).notNull().default('user'),
    /** The temporary text of the day, which the next one replaces. */
    isDaily: integer({ mode: 'boolean' }).notNull().default(false),
    /**
     * What AI said about its words and names: {"words":[{"word":"垃圾","isKey":true}],"names":[]}.
     * Null until AI was asked. What it says about sentences is in `reader_text_explanations`.
     */
    help: text({ mode: 'json' }).$type<TextHelp>(),
    /** When the user said that they have finished it. */
    finishedAt: timestamp(),
    /** Null for texts from before this was stored. */
    createdAt: timestamp(),
    updatedAt: timestamp().notNull(),
  },
  (table) => [
    index('reader_texts_user_id_idx').on(table.userId),
    uniqueIndex('reader_texts_daily_idx')
      .on(table.userId)
      .where(sql`${table.isDaily} = 1`),
  ],
)

/** The words of a saved text, so that it is split only when it changes. */
export const readerTextWordsTable = snakeCase.table(
  'reader_text_words',
  {
    textId: integer()
      .notNull()
      .references(() => readerTextsTable.id, { onDelete: 'cascade' }),
    phraseId: integer()
      .notNull()
      .references(() => phrasesTable.id, { onDelete: 'cascade' }),
    count: integer().notNull(),
  },
  (table) => [
    primaryKey({
      name: 'reader_text_words_pk',
      columns: [table.textId, table.phraseId],
    }),
    index('reader_text_words_phrase_id_idx').on(table.phraseId),
  ],
)

/** What AI said about sentences of a saved text. Private, like the text. */
export const readerTextExplanationsTable = snakeCase.table(
  'reader_text_explanations',
  {
    textId: integer()
      .notNull()
      .references(() => readerTextsTable.id, { onDelete: 'cascade' }),
    /** As `sentenceAt` finds it in the content. */
    sentence: text().notNull(),
    explanation: text({ mode: 'json' }).$type<SentenceExplanation>().notNull(),
  },
  (table) => [
    primaryKey({
      name: 'reader_text_explanations_pk',
      columns: [table.textId, table.sentence],
    }),
  ],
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

/** A list of words, or a section of one: then the parent is the list. Never deeper. */
export const wordListsTable = snakeCase.table(
  'word_lists',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    parentId: integer().references((): AnySQLiteColumn => wordListsTable.id, {
      onDelete: 'cascade',
    }),
    name: text().notNull(),
    /** Among the lists of the user, or the sections of the list. */
    position: integer().notNull(),
  },
  (table) => [
    // two, because nulls never count as equal
    uniqueIndex('word_lists_name_idx')
      .on(table.userId, table.name)
      .where(sql`${table.parentId} IS NULL`),
    uniqueIndex('word_lists_section_name_idx')
      .on(table.parentId, table.name)
      .where(sql`${table.parentId} IS NOT NULL`),
    index('word_lists_user_id_idx').on(table.userId),
  ],
)

/**
 * The words of a list, whether the dictionary has them or not. They therefore do not refer to
 * a phrase; `isSameWord` says which one is meant.
 */
export const wordListWordsTable = snakeCase.table(
  'word_list_words',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    listId: integer()
      .notNull()
      .references(() => wordListsTable.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    charText: text().notNull(),
    /** As in the phrase; empty while it is not known which reading is meant. */
    pinyinText: text().notNull().default(''),
  },
  (table) => [
    uniqueIndex('word_list_words_word_idx').on(
      table.listId,
      table.charText,
      table.pinyinText,
    ),
    index('word_list_words_char_text_idx').on(table.charText),
  ],
)
