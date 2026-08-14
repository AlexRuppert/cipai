import { paginationQuery } from '@/server/api/utils'
import { flashcards, flashcardsToTags, phrases, tags } from '@/server/db/schema'
import { createInsertSchema, createSelectSchema } from 'drizzle-typebox'
import { t, type Static } from 'elysia'

const flashcardInsert = createInsertSchema(flashcards)
const flashcardToTagInsert = createInsertSchema(flashcardsToTags)
const flashcardSelect = createSelectSchema(flashcards)
const phraseGetResult = createSelectSchema(phrases)
const tagGetResult = createSelectSchema(tags)

export type FlashcardPostInput = Static<typeof flashcardPostInput>
export const flashcardPostInput = t.Object({
  phraseId: flashcardInsert.properties.phraseId,
  userId: t.Optional(flashcardInsert.properties.userId),
  tagIds: t.Optional(t.Array(flashcardToTagInsert.properties.tagId)),
})

export type FlashcardPutInput = Static<typeof flashcardPutInput>
export const flashcardPutInput = t.Object({
  tagIds: t.Array(flashcardToTagInsert.properties.tagId),
})

export type FlashcardsQuery = Static<typeof flashcardsQuery>
export const flashcardsQuery = t.Object({
  phraseId: t.Optional(flashcardInsert.properties.phraseId),
  tagId: t.Optional(flashcardToTagInsert.properties.tagId),
  ...paginationQuery.properties,
})

export type FlashcardGetResult = Static<typeof flashcardGetResult>
export const flashcardGetResult = t.Intersect([
  flashcardSelect,
  t.Object({
    phrase: phraseGetResult,
    tags: t.Array(tagGetResult),
  }),
])
