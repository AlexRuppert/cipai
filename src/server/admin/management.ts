import { auth } from '@/auth'
import { PhraseMaintenance } from '@/server/api/dictionary/phrases/phraseMaintenance'
import { isLocked } from '@/lib/flashcard/directions'
import db from '@/server/db/connection'
import {
  flashcardDirectionsTable,
  flashcardReviewLogsTable,
  flashcardsTable,
  phrasesTable,
  user,
} from '@/server/db/schema'
import { eq, inArray, sql, type Column } from 'drizzle-orm'

/** Deletes a user and, through cascades, everything that belongs to them. */
export function removeAccount(id: string): boolean {
  return db.transaction((tx) => {
    const removed = tx
      .delete(user)
      .where(eq(user.id, id))
      .returning({ id: user.id })
      .all()
    PhraseMaintenance.removeUnusedRetired(tx)
    return removed.length > 0
  })
}

export function findUserId(username: string): string {
  const account = db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.username, username))
    .get()
  if (!account) throw new Error(`No user named ${username}.`)
  return account.id
}

/**
 * For testing: lets days pass for one user by moving their schedules and review history
 * into the past. Clocks and sessions stay as they are. The history then has wrong dates
 * for good. Returns the resulting schedule, the earliest first.
 */
export function advanceSchedules(userId: string, days: number) {
  if (!Number.isFinite(days) || days < 0) {
    throw new Error('The number of days must be 0 or more.')
  }
  const earlier = (column: Column) =>
    sql`strftime('%Y-%m-%dT%H:%M:%fZ', ${column}, ${`-${(days * 86_400).toFixed(3)} seconds`})`

  return db.transaction((tx) => {
    const cards = tx
      .select({ id: flashcardsTable.id })
      .from(flashcardsTable)
      .where(eq(flashcardsTable.userId, userId))
    const ownDirections = inArray(flashcardDirectionsTable.flashcardId, cards)

    tx.update(flashcardDirectionsTable)
      .set({
        due: earlier(flashcardDirectionsTable.due),
        lastReview: earlier(flashcardDirectionsTable.lastReview),
      })
      .where(ownDirections)
      .run()
    tx.update(flashcardReviewLogsTable)
      .set({
        reviewedAt: earlier(flashcardReviewLogsTable.reviewedAt),
        scheduleBefore: null, // its dates no longer fit
      })
      .where(
        inArray(
          flashcardReviewLogsTable.flashcardDirectionId,
          tx
            .select({ id: flashcardDirectionsTable.id })
            .from(flashcardDirectionsTable)
            .where(ownDirections),
        ),
      )
      .run()

    const rows = tx
      .select({
        flashcardId: flashcardDirectionsTable.flashcardId,
        phrase: phrasesTable.charText,
        direction: flashcardDirectionsTable.direction,
        isActive: flashcardDirectionsTable.isActive,
        state: flashcardDirectionsTable.state,
        reps: flashcardDirectionsTable.reps,
        lapses: flashcardDirectionsTable.lapses,
        due: flashcardDirectionsTable.due,
      })
      .from(flashcardDirectionsTable)
      .innerJoin(
        flashcardsTable,
        eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
      )
      .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
      .where(eq(flashcardsTable.userId, userId))
      .orderBy(flashcardDirectionsTable.due)
      .all()
    const cardRows = Map.groupBy(rows, (row) => row.flashcardId)
    return rows.map((row) => ({
      ...row,
      isLocked: isLocked(row, cardRows.get(row.flashcardId)!),
    }))
  })
}

export async function setupAccount(username: string, password: string) {
  const email = `${username}@foo.bar`

  await auth.api.signUpEmail({
    body: {
      email, // required
      name: username, // required
      password, // required
      username,
      displayUsername: username,
    },
  })
}
