import db from '@/server/db/connection'
import { flashcardDirectionsTable, flashcardsTable } from '@/server/db/schema'
import { isLocked, type Skill } from '@/lib/flashcard/directions'
import { changeSkills, NEXT_SKILL_AFTER_DAYS } from '@/lib/flashcard/skills'
import { addDays } from 'date-fns'
import { getColumns } from 'drizzle-orm'
import { and, eq } from 'drizzle-orm/sqlite-core/expressions'
import { mapProp } from '../collection'
import type { FlashcardDirectionsDto } from '../fsrs/fsrs.schema'
import { FsrsService } from '../fsrs/fsrs.service'
import { SettingsService } from '../settings/settings.service'
import { forgetKnown, isOwn, ownDirections } from './own-cards'

/** Whether the direction is still as the user saw it. */
const isUnchanged = (
  row: FlashcardDirectionsDto.Row.Select,
  { reps, lastReview }: FlashcardDirectionsDto.Input.Undo,
) =>
  row.reps === reps &&
  (lastReview === undefined ||
    row.lastReview?.getTime() === lastReview?.getTime())

/**
 * Whether the answer was given before the user took one back or reset the word, perhaps on
 * another device. It then arrived late, or again because its confirmation got lost.
 */
const isRevoked = (
  { revokedAt }: FlashcardDirectionsDto.Row.Select,
  givenAt: Date,
) => !!revokedAt && givenAt < revokedAt

/** Changes to the schedules of cards: answers, undo, reset and skills. */
export abstract class ReviewService {
  /** Saves all ratings, or none if one of them no longer applies. */
  static review(
    id: number,
    ratings: FlashcardDirectionsDto.Input.Review[],
    userId: string,
    now = new Date(),
  ): 'saved' | 'not-found' | 'conflict' {
    return db.transaction((tx) => {
      const rows = ownDirections(id, userId, tx)
      if (!rows.length) return 'not-found'

      const reviews = ratings.flatMap((answer) => {
        const row = rows.find((r) => r.direction === answer.direction)
        // locked again if the word was reset on another device
        const canReview =
          row?.isActive &&
          !isLocked(row, rows) &&
          isUnchanged(row, answer) &&
          !isRevoked(row, now)
        return canReview ? [{ row, rating: answer.rating }] : []
      })
      const directions = new Set(reviews.map(({ row }) => row.id))
      if (directions.size !== ratings.length) return 'conflict'

      if (ratings.some(({ rating }) => rating === 'again')) {
        forgetKnown([id], userId, tx)
      }

      const { retention } = SettingsService.get(userId, tx)
      const updated = new Map(
        reviews.map(({ row, rating }) => [
          row.id,
          FsrsService.review(row, rating, now, retention, tx),
        ]),
      )
      const after = rows.map((row) => updated.get(row.id) ?? row)
      const unlocked = rows.filter(
        (row) =>
          isLocked(row, rows) && !updated.has(row.id) && !isLocked(row, after),
      )
      FsrsService.unlock(
        unlocked.map((row) => row.id),
        addDays(now, NEXT_SKILL_AFTER_DAYS),
        tx,
      )
      return 'saved'
    })
  }

  /** Takes back the last rating of all given directions, or of none. */
  static undoReview(
    id: number,
    answers: FlashcardDirectionsDto.Input.Undo[],
    userId: string,
    now = new Date(),
  ): 'undone' | 'not-found' | 'conflict' {
    const conflict = new Error('conflict')
    try {
      return db.transaction((tx) => {
        const rows = ownDirections(id, userId, tx)
        if (!rows.length) return 'not-found'
        const chosen = new Set(answers.map((answer) => answer.direction))
        if (chosen.size !== answers.length) throw conflict
        for (const answer of answers) {
          const row = rows.find((r) => r.direction === answer.direction)
          // thrown, so that directions already undone are rolled back
          if (!row || !isUnchanged(row, answer)) throw conflict
          if (!FsrsService.undo(row, now, tx)) throw conflict
        }
        return 'undone'
      })
    } catch (error) {
      if (error === conflict) return 'conflict'
      throw error
    }
  }

  /**
   * Makes words new again and deletes their review history. Tags and notes stay. Returns
   * how many of the cards are the user's.
   */
  static reset(ids: number[], userId: string, now = new Date()): number {
    return db.transaction((tx) => {
      const rows = tx
        .select({
          id: flashcardDirectionsTable.id,
          flashcardId: flashcardDirectionsTable.flashcardId,
        })
        .from(flashcardDirectionsTable)
        .innerJoin(
          flashcardsTable,
          eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
        )
        .where(isOwn(ids, userId))
        .all()
      if (!rows.length) return 0
      forgetKnown(ids, userId, tx)
      FsrsService.reset(mapProp(rows, 'id'), now, tx)
      return new Set(mapProp(rows, 'flashcardId')).size
    })
  }

  /**
   * Turns on exactly these skills; without any, the words are excluded from review. Schedules and history of the others are kept for when
   * they are turned on again. Returns how many of the cards are the user's.
   */
  static setSkills(
    ids: number[],
    skills: Skill[],
    userId: string,
    now = new Date(),
  ): number {
    return db.transaction((tx) => {
      const chosen = new Set(ids)
      const own = tx
        .select(getColumns(flashcardDirectionsTable))
        .from(flashcardDirectionsTable)
        .innerJoin(
          flashcardsTable,
          eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
        )
        .where(
          and(
            eq(flashcardsTable.userId, userId),
            ids.length === 1 ? eq(flashcardsTable.id, ids[0]!) : undefined,
          ),
        )
        .all()
        .filter(({ flashcardId }) => chosen.has(flashcardId))
      const cards = Map.groupBy(own, ({ flashcardId }) => flashcardId)
      for (const rows of cards.values()) {
        FsrsService.saveSkills(changeSkills(rows, skills, now), tx)
      }
      return cards.size
    })
  }
}
