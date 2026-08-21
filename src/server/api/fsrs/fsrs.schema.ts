import { flashcardDirections } from '@/server/db/schema'
import { createInsertSchema, createSelectSchema } from 'drizzle-typebox'
import { t, type Static } from 'elysia'

export const fsrsDirectionSelect = createSelectSchema(flashcardDirections)
export type FsrsDirectionSelect = Static<typeof fsrsDirectionSelect>

export const fsrsDirectionGetResult = t.Intersect([
  t.Omit(fsrsDirectionSelect, ['flashcardId']),
])
export type FsrsDirectionGetResult = Static<typeof fsrsDirectionGetResult>
