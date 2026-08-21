import { paginationQuery } from '@/server/api/schema'
import { flashcards, flashcardsToTags, phrases, tags } from '@/server/db/schema'
import { createInsertSchema, createSelectSchema } from 'drizzle-typebox'
import { t, type Static } from 'elysia'
import { phrasesGetResult } from '../dictionary/phrases/phrases.schema'
import { tagGetResult } from '../tags/tags.schema'
import { fsrsDirectionGetResult } from '../fsrs/fsrs.schema'
import type { Debug } from '@/server/db/query-types'

export type FlashcardInsert = Static<typeof flashcardInsert>
export type FlashcardToTagInsert = Static<typeof flashcardToTagInsert>
const flashcardInsert = createInsertSchema(flashcards)
const flashcardToTagInsert = createInsertSchema(flashcardsToTags)
export type FlashcardSelect = Static<typeof flashcardSelect>
const flashcardSelect = createSelectSchema(flashcards)

export type FlashcardPostInput = Static<typeof flashcardPostInput>
export const flashcardPostInput = t.Object({
  phraseKey: t.String(),
  tagNames: t.Optional(t.Array(t.String())),
})

export type FlashcardPutInput = Static<typeof flashcardPutInput>
export const flashcardPutInput = t.Object({
  tagNames: t.Array(t.String()),
})

export type FlashcardsQuery = Static<typeof flashcardsQuery>
export const flashcardsQuery = t.Object({
  phraseQuery: t.Optional(t.String()),
  tagNames: t.Optional(t.Array(t.String())),
})

export type FlashcardGetResult = Static<typeof flashcardGetResult>
export const flashcardGetResult = t.Intersect([
  t.Omit(flashcardSelect, ['userId']),

  t.Object({
    phrase: phrasesGetResult,
    tags: t.Array(tagGetResult),
    directions: t.Array(fsrsDirectionGetResult),
  }),
])

type a = Debug<FlashcardGetResult['directions']>
