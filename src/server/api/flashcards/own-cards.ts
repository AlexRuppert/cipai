import type { DbExecutor } from '@/server/db/connection'
import { listed } from '@/server/db/listed'
import {
  flashcardDirectionsTable,
  flashcardsTable,
  knownPhrasesTable,
} from '@/server/db/schema'
import { getColumns } from 'drizzle-orm'
import { and, eq, inArray } from 'drizzle-orm/sqlite-core/expressions'

/** Those of these cards that belong to the user. */
export function isOwn(ids: number[], userId: string) {
  return and(
    eq(flashcardsTable.userId, userId),
    inArray(flashcardsTable.id, listed(ids)),
  )
}

/** The directions of a card; none if it is not the user's. */
export function ownDirections(id: number, userId: string, tx: DbExecutor) {
  return tx
    .select(getColumns(flashcardDirectionsTable))
    .from(flashcardDirectionsTable)
    .innerJoin(
      flashcardsTable,
      eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
    )
    .where(and(eq(flashcardsTable.id, id), eq(flashcardsTable.userId, userId)))
    .all()
}

/** The user no longer knows the words of these cards, or starts over with them. */
export function forgetKnown(ids: number[], userId: string, tx: DbExecutor) {
  const phraseIds = tx
    .select({ id: flashcardsTable.phraseId })
    .from(flashcardsTable)
    .where(isOwn(ids, userId))
  tx.delete(knownPhrasesTable)
    .where(
      and(
        eq(knownPhrasesTable.userId, userId),
        inArray(knownPhrasesTable.phraseId, phraseIds),
      ),
    )
    .run()
}
