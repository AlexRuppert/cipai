import db from '@/server/db/connection'
import {
  flashcardDirectionsTable,
  flashcardReviewLogsTable,
  flashcardsTable,
  flashcardsToTagsTable,
} from '@/server/db/schema'
import { inPractice } from '@/lib/flashcard/directions'
import { getColumns } from 'drizzle-orm'
import { and, eq, inArray } from 'drizzle-orm/sqlite-core/expressions'
import { mapProp } from '../collection'
import { SettingsService } from '../settings/settings.service'
import { FlashcardsService } from './flashcards.service'
import { ownDirections } from './own-cards'
import { ReviewService } from './review.service'

/** Library cards of words that the user marks as known. */
export abstract class KnownWordsService {
  /**
   * Adds words that the user knows already, as if each had just passed its first review.
   * Words that are in the library stay as they are. Call it inside a transaction.
   */
  static addKnown(phraseIds: number[], userId: string, now = new Date()) {
    const owned = new Set(
      mapProp(KnownWordsService.cardsOf(phraseIds, userId), 'phraseId'),
    )
    const { newWordSkills } = SettingsService.get(userId)
    for (const phraseId of phraseIds) {
      if (owned.has(phraseId)) continue
      const id = FlashcardsService.addCard(
        phraseId,
        userId,
        newWordSkills,
        now,
        db,
      )
      const asked = inPractice(ownDirections(id, userId, db))
      ReviewService.review(
        id,
        asked.map(({ direction }) => ({ direction, rating: 'good', reps: 0 })),
        userId,
        now,
      )
    }
  }

  /**
   * Removes the cards that `addKnown` made, unless the user did anything with them since.
   * Such a card has only answers from the moment it was added.
   */
  static removeUntouchedKnown(phraseIds: number[], userId: string) {
    for (const card of KnownWordsService.cardsOf(phraseIds, userId)) {
      const answers = db
        .select({ at: flashcardReviewLogsTable.reviewedAt })
        .from(flashcardReviewLogsTable)
        .innerJoin(
          flashcardDirectionsTable,
          eq(
            flashcardReviewLogsTable.flashcardDirectionId,
            flashcardDirectionsTable.id,
          ),
        )
        .where(eq(flashcardDirectionsTable.flashcardId, card.id))
        .all()
      const isUntouched =
        answers.length > 0 &&
        answers.every(({ at }) => at.getTime() === card.createdAt.getTime()) &&
        card.note === null &&
        !db
          .select()
          .from(flashcardsToTagsTable)
          .where(eq(flashcardsToTagsTable.flashcardId, card.id))
          .get()
      if (isUntouched) FlashcardsService.delete([card.id], userId)
    }
  }

  private static cardsOf(phraseIds: number[], userId: string) {
    return db
      .select(getColumns(flashcardsTable))
      .from(flashcardsTable)
      .where(
        and(
          eq(flashcardsTable.userId, userId),
          inArray(flashcardsTable.phraseId, phraseIds),
        ),
      )
      .all()
  }
}
