import db, { type DbExecutor } from '@/server/db/connection'
import {
  flashcardDirectionsTable,
  flashcardsTable,
  phrasesTable,
} from '@/server/db/schema'
import type {
  DbQueryResultRelations,
  FindManyWhere,
} from '@/server/db/query-types'
import { presentKeysFor } from '@/server/db/query-types'
import {
  PhrasesService,
  withSegments,
} from '../dictionary/phrases/phrases.service'
import { PhraseMaintenance } from '../dictionary/phrases/phraseMaintenance'
import { FsrsService } from '../fsrs/fsrs.service'
import { SettingsService } from '../settings/settings.service'
import { TagsService } from '../tags/tags.service'
import type { RetentionLevel } from '@/lib/settings/user-settings'
import { mapProp, normalizeQueryStringArray } from '../collection'
import type { FlashcardDirectionsDto } from '../fsrs/fsrs.schema'
import { PAGE_SIZE } from '@/lib/flashcard/pages'
import type { FlashcardDto } from './flashcards.schema'
import { and, eq, isNull } from 'drizzle-orm/sqlite-core/expressions'
import { getColumns } from 'drizzle-orm'
import { isLocked } from '@/lib/flashcard/directions'
import { addDays } from 'date-fns'

/** So that the answers just seen do not give Speak and Listen away. */
const UNLOCK_AFTER_DAYS = 1

/** Everything `mapDbToDtoFlashcard` needs for a complete flashcard. */
const withDetails = {
  phrasesTable: { with: withSegments },
  tagsTable: true,
  flashcardDirectionsTable: true,
} as const

type FlashcardQueryResult = DbQueryResultRelations<
  FlashcardDto.Row.Select,
  typeof FlashcardsService.queryFlashcard
>

/** Whether the direction is still as the user saw it. */
const isUnchanged = (
  row: FlashcardDirectionsDto.Row.Select,
  { reps, lastReview }: FlashcardDirectionsDto.Input.Undo,
) =>
  row.reps === reps &&
  (lastReview === undefined ||
    row.lastReview?.getTime() === lastReview?.getTime())

export abstract class FlashcardsService {
  private static async mapDbToDtoFlashcard(
    flashcardRows: FlashcardQueryResult[],
  ): Promise<FlashcardDto.Output.Get[]> {
    if (!flashcardRows.length) return []

    return flashcardRows
      .filter(presentKeysFor<FlashcardQueryResult>()('phrasesTable'))
      .map((row) => {
        return {
          ...row,
          phrase: PhrasesService.mapDbToDtoPhrase(row.phrasesTable),
          tags: row.tagsTable ?? [],
          directions:
            row.flashcardDirectionsTable?.toSorted((a, b) =>
              a.direction.localeCompare(b.direction),
            ) ?? [],
        }
      })
  }

  static async all(
    query: FlashcardDto.Input.Query,
    userId: string,
  ): Promise<FlashcardDto.Output.Page> {
    const { phraseQuery, tagNames, offset = 0, limit = PAGE_SIZE } = query

    let tagQuery = normalizeQueryStringArray(tagNames)
    let hasTagQuery = tagQuery.length > 0

    const whereClause: FindManyWhere<typeof db.query.flashcardsTable> = {
      userId,
      ...(await FlashcardsService.matchesPhrase(phraseQuery, userId)),
    }
    let tagIds: number[] = []
    if (hasTagQuery) {
      let tags = await TagsService.getByNames(tagQuery, userId)
      tagIds = tags.map((tag) => tag.id)
    }

    const flashcardRows = await db.query.flashcardsTable.findMany({
      where: whereClause,
      with: {
        ...withDetails,
        tagsTable: hasTagQuery ? { where: { id: { in: tagIds } } } : true,
      },
      // the id keeps pages stable for cards added at the same moment
      orderBy: {
        createdAt: 'desc',
        id: 'desc',
      },
      offset,
      limit,
    })
    const matching = await db.query.flashcardsTable.findMany({
      where: whereClause,
      columns: { id: true },
    })

    return {
      items: await FlashcardsService.mapDbToDtoFlashcard(flashcardRows),
      total: matching.length,
    }
  }

  /** The condition for a text search in the user's own cards; empty without a text. */
  private static async matchesPhrase(
    phraseQuery: string | undefined,
    userId: string,
  ) {
    if (!phraseQuery?.trim()) return {}
    const phrases = await PhrasesService.searchPhrases(
      phraseQuery,
      userId,
      'library',
    )
    return { phraseId: { in: phrases.map((phrase) => phrase.id) } }
  }

  static async queryFlashcard(id: number, userId: string) {
    return db.query.flashcardsTable.findFirst({
      where: {
        id,
        userId,
      },
      with: withDetails,
    })
  }

  static async get(
    id: number,
    userId: string,
  ): Promise<FlashcardDto.Output.Get | undefined> {
    const flashcardRow = await FlashcardsService.queryFlashcard(id, userId)
    if (!flashcardRow) return undefined

    const mapped = await FlashcardsService.mapDbToDtoFlashcard([flashcardRow])
    return mapped[0]
  }

  /** A flashcard with the intervals that its next ratings would lead to. */
  static async getForReview(
    id: number,
    userId: string,
  ): Promise<FlashcardDto.Output.Get | undefined> {
    const flashcard = await FlashcardsService.get(id, userId)
    if (!flashcard) return undefined
    const { retention } = SettingsService.get(userId)
    return FlashcardsService.withIntervals(flashcard, new Date(), retention)
  }

  private static withIntervals(
    flashcard: FlashcardDto.Output.Get,
    now: Date,
    retention: RetentionLevel,
  ): FlashcardDto.Output.Get {
    return {
      ...flashcard,
      directions: flashcard.directions.map((row) => ({
        ...row,
        intervals: FsrsService.intervals(row, now, retention),
      })),
    }
  }

  private static ownDirections(id: number, userId: string, tx: DbExecutor) {
    return tx
      .select(getColumns(flashcardDirectionsTable))
      .from(flashcardDirectionsTable)
      .innerJoin(
        flashcardsTable,
        eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
      )
      .where(
        and(eq(flashcardsTable.id, id), eq(flashcardsTable.userId, userId)),
      )
      .all()
  }

  static async create(
    payload: FlashcardDto.Input.Post,
    userId: string,
  ): Promise<FlashcardDto.Output.Get | undefined> {
    const phrase = await db.query.phrasesTable.findFirst({
      where: {
        id: payload.phraseId,
      },
      columns: {
        id: true,
      },
    })

    if (!phrase) return undefined

    const now = new Date()

    const tagIds = payload.tagNames?.length
      ? mapProp(await TagsService.getByNames(payload.tagNames, userId), 'id')
      : []

    // All or nothing: a card without directions could never be reviewed.
    const flashcardId = db.transaction((tx) => {
      tx.insert(flashcardsTable)
        .values({
          phraseId: phrase.id,
          userId,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing()
        .run()
      const flashcard = tx
        .select({ id: flashcardsTable.id })
        .from(flashcardsTable)
        .where(
          and(
            eq(flashcardsTable.phraseId, phrase.id),
            eq(flashcardsTable.userId, userId),
          ),
        )
        .get()
      if (!flashcard) throw new Error('The flashcard was not saved.')

      TagsService.linkTags(flashcard.id, tagIds, tx)
      FsrsService.create(flashcard.id, tx)
      PhraseMaintenance.restorePhrases(eq(phrasesTable.id, phrase.id), tx)
      return flashcard.id
    })
    return FlashcardsService.get(flashcardId, userId)
  }

  /** Saves all ratings, or none if one of them no longer applies. */
  static review(
    id: number,
    ratings: FlashcardDirectionsDto.Input.Review[],
    userId: string,
    now = new Date(),
  ): 'saved' | 'not-found' | 'conflict' {
    return db.transaction((tx) => {
      const rows = FlashcardsService.ownDirections(id, userId, tx)
      if (!rows.length) return 'not-found'

      const reviews = ratings.flatMap((answer) => {
        const row = rows.find((r) => r.direction === answer.direction)
        // locked again if the word was reset on another device
        const canReview =
          row?.isActive && !isLocked(row, rows) && isUnchanged(row, answer)
        return canReview ? [{ row, rating: answer.rating }] : []
      })
      const directions = new Set(reviews.map(({ row }) => row.id))
      if (directions.size !== ratings.length) return 'conflict'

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
        addDays(now, UNLOCK_AFTER_DAYS),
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
  ): 'undone' | 'not-found' | 'conflict' {
    const conflict = new Error('conflict')
    try {
      return db.transaction((tx) => {
        const rows = FlashcardsService.ownDirections(id, userId, tx)
        if (!rows.length) return 'not-found'
        const chosen = new Set(answers.map((answer) => answer.direction))
        if (chosen.size !== answers.length) throw conflict
        for (const answer of answers) {
          const row = rows.find((r) => r.direction === answer.direction)
          // thrown, so that directions already undone are rolled back
          if (!row || !isUnchanged(row, answer) || !FsrsService.undo(row, tx))
            throw conflict
        }
        return 'undone'
      })
    } catch (error) {
      if (error === conflict) return 'conflict'
      throw error
    }
  }

  /** Makes the word new again and deletes its review history. Tags stay. */
  static reset(id: number, userId: string): boolean {
    return db.transaction((tx) => {
      const rows = FlashcardsService.ownDirections(id, userId, tx)
      if (!rows.length) return false
      FsrsService.reset(
        rows.map((row) => row.id),
        tx,
      )
      return true
    })
  }

  /** Removes the card with its schedules, history and tag assignments. */
  static delete(id: number, userId: string): boolean {
    return db.transaction((tx) => {
      const removed = tx
        .delete(flashcardsTable)
        .where(
          and(eq(flashcardsTable.id, id), eq(flashcardsTable.userId, userId)),
        )
        .returning({ id: flashcardsTable.id })
        .all()
      PhraseMaintenance.removeUnusedRetired(tx)
      return removed.length > 0
    })
  }

  static async assignTags(
    id: number,
    tagIds: number[],
    userId: string,
  ): Promise<FlashcardDto.Output.Get | undefined> {
    const flashcard = await db.query.flashcardsTable.findFirst({
      where: { id, userId },
      columns: { id: true },
    })
    if (!flashcard) return undefined

    await TagsService.attachTagsByIds(id, tagIds, userId)
    return FlashcardsService.get(id, userId)
  }

  static async removeTags(
    id: number,
    tagIds: number[],
    userId: string,
  ): Promise<FlashcardDto.Output.Get | undefined> {
    const flashcard = await db.query.flashcardsTable.findFirst({
      where: { id, userId },
      columns: { id: true },
    })
    if (!flashcard) return undefined

    await TagsService.detachTagsByIds(id, tagIds, userId)
    return FlashcardsService.get(id, userId)
  }

  static async fixFlashcards() {
    const sq = db
      .select({
        id: flashcardsTable.id,
        flashcardDirectionsTableDirection: flashcardDirectionsTable.direction,
      })
      .from(flashcardsTable)
      .leftJoin(
        flashcardDirectionsTable,
        eq(flashcardsTable.id, flashcardDirectionsTable.flashcardId),
      )
      .as('sq')

    const flashcardsWithoutDirections = await db
      .selectDistinct({ id: sq.id })
      .from(sq)
      .where(isNull(sq.flashcardDirectionsTableDirection))

    for (const { id } of flashcardsWithoutDirections) {
      FsrsService.create(id)
    }
    console.log(flashcardsWithoutDirections)
  }

  static async getScheduled(
    userId: string,
    dueInDays = 2,
    /** Without a limit all of them, which a review session needs. */
    {
      offset = 0,
      limit = Infinity,
      intervals = true,
      phraseQuery,
    }: Omit<FlashcardDto.Input.ScheduledQuery, 'dueInDays'> = {},
  ): Promise<FlashcardDto.Output.ScheduledPage> {
    const now = new Date()
    const dueUntil = addDays(now, dueInDays)
    const flashcardRows = await db.query.flashcardsTable.findMany({
      where: {
        userId,
        ...(await FlashcardsService.matchesPhrase(phraseQuery, userId)),
        flashcardDirectionsTable: { isActive: true, due: { lte: dueUntil } },
      },
      with: withDetails,
    })

    const scheduled = flashcardRows.flatMap((row) => {
      const all = row.flashcardDirectionsTable
      const due = Math.min(
        ...all
          .filter((d) => d.isActive && !isLocked(d, all))
          .map((d) => d.due.getTime()),
      )
      return due <= dueUntil.getTime() ? [{ row, due }] : []
    })
    const flashcards = await FlashcardsService.mapDbToDtoFlashcard(
      scheduled
        .toSorted((a, b) => a.due - b.due || a.row.id - b.row.id)
        .slice(offset, offset + limit)
        .map(({ row }) => row),
    )
    const { retention } = SettingsService.get(userId)
    return {
      items: intervals
        ? flashcards.map((flashcard) =>
            FlashcardsService.withIntervals(flashcard, now, retention),
          )
        : flashcards,
      total: scheduled.length,
      now,
    }
  }
}
