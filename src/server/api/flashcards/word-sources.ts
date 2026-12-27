import { OFTEN_FORGOTTEN } from '@/lib/flashcard/filter'
import type { WordSource } from '@/lib/reader/text-wishes'
import db from '@/server/db/connection'
import { listed } from '@/server/db/listed'
import {
  flashcardDirectionsTable,
  flashcardsTable,
  flashcardsToTagsTable,
} from '@/server/db/schema'
import { and, eq, inArray, max } from 'drizzle-orm'
import { mapProp } from '../collection'

/** Between the first and the last answer of one time of learning. */
const RECENT_MS = 12 * 60 * 60 * 1000

/**
 * Tells of the id of a word whether it is from the source the user chose for AI. Words that are
 * excluded from review never are.
 */
export function fromSource(
  { source, tagIds }: { source: WordSource; tagIds: number[] },
  userId: string,
): (phraseId: number) => boolean {
  const cards = activeCards(userId)
  const tagged =
    source === 'tags' ? withTags(tagIds, userId) : new Set<number>()
  const last = [...cards.values()].reduce(
    (latest, { lastReview }) => Math.max(latest, lastReview),
    0,
  )
  return (id) => {
    const card = cards.get(id)
    if (!card) return false
    if (source === 'forgotten') return card.lapses >= OFTEN_FORGOTTEN
    if (source === 'recent')
      return card.lastReview > 0 && card.lastReview >= last - RECENT_MS
    return source === 'tags' ? tagged.has(id) : true
  }
}

/** By word: what is needed of the cards that are not excluded from review. */
function activeCards(userId: string) {
  const directions = flashcardDirectionsTable
  const rows = db
    .select({
      phraseId: flashcardsTable.phraseId,
      lapses: max(directions.lapses),
      lastReview: max(directions.lastReview),
    })
    .from(flashcardsTable)
    .innerJoin(directions, eq(directions.flashcardId, flashcardsTable.id))
    .where(
      and(eq(flashcardsTable.userId, userId), eq(directions.isActive, true)),
    )
    .groupBy(flashcardsTable.phraseId)
    .all()
  return new Map(
    rows.map(({ phraseId, lapses, lastReview }) => [
      phraseId,
      { lapses: lapses ?? 0, lastReview: lastReview?.getTime() ?? 0 },
    ]),
  )
}

function withTags(tagIds: number[], userId: string): Set<number> {
  const rows = db
    .select({ id: flashcardsTable.phraseId })
    .from(flashcardsToTagsTable)
    .innerJoin(
      flashcardsTable,
      eq(flashcardsTable.id, flashcardsToTagsTable.flashcardId),
    )
    .where(
      and(
        eq(flashcardsTable.userId, userId),
        inArray(flashcardsToTagsTable.tagId, listed(tagIds)),
      ),
    )
    .all()
  return new Set(mapProp(rows, 'id'))
}
