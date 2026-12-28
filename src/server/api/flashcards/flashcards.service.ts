import db, { type DbExecutor } from '@/server/db/connection'
import {
  flashcardDirectionsTable,
  flashcardsTable,
  phrasesTable,
} from '@/server/db/schema'
import type { DbQueryResultRelations } from '@/server/db/query-types'
import { presentKeysFor } from '@/server/db/query-types'
import type { Skill } from '@/lib/flashcard/directions'
import { cleanNote, type SavedNote } from '@/lib/flashcard/notes'
import type { RetentionLevel } from '@/lib/settings/user-settings'
import { and, eq, isNull } from 'drizzle-orm/sqlite-core/expressions'
import { mapProp } from '../collection'
import {
  PhrasesService,
  withSegments,
} from '../dictionary/phrases/phrases.service'
import { PhraseMaintenance } from '../dictionary/phrases/phraseMaintenance'
import { FsrsService } from '../fsrs/fsrs.service'
import { SettingsService } from '../settings/settings.service'
import { TagsService } from '../tags/tags.service'
import { WordListsService } from '../word-lists/word-lists.service'
import type { FlashcardDto } from './flashcards.schema'
import { forgetKnown, isOwn } from './own-cards'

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

/** The cards themselves. Which ones to show is in LibraryService, answers are in ReviewService. */
export abstract class FlashcardsService {
  private static async mapDbToDtoFlashcard(
    flashcardRows: FlashcardQueryResult[],
  ): Promise<FlashcardDto.Output.Get[]> {
    if (!flashcardRows.length) return []

    const rows = flashcardRows.filter(
      presentKeysFor<FlashcardQueryResult>()('phrasesTable'),
    )
    // all rows of a request belong to the same user
    const listsOf = WordListsService.createNamedLookup(
      flashcardRows[0]!.userId,
      mapProp(rows, 'phrasesTable'),
    )
    return rows.map((row) => {
      return {
        ...row,
        phrase: PhrasesService.mapDbToDtoPhrase(row.phrasesTable),
        tags: row.tagsTable ?? [],
        lists: listsOf(row.phrasesTable),
        directions:
          row.flashcardDirectionsTable?.toSorted((a, b) =>
            a.direction.localeCompare(b.direction),
          ) ?? [],
      }
    })
  }

  /** The complete cards, in the same order. */
  static async load(
    cards: { id: number }[],
    userId: string,
  ): Promise<FlashcardDto.Output.Get[]> {
    const rows = await db.query.flashcardsTable.findMany({
      where: { userId, id: { in: mapProp(cards, 'id') } },
      with: withDetails,
    })
    const byId = new Map(
      (await FlashcardsService.mapDbToDtoFlashcard(rows)).map((card) => [
        card.id,
        card,
      ]),
    )
    return cards.flatMap(({ id }) => byId.get(id) ?? [])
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

  static withIntervals(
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

    const [flashcardId] = await FlashcardsService.addCards(
      [phrase.id],
      payload.tagNames,
      userId,
      payload.skills,
    )
    return FlashcardsService.get(flashcardId!, userId)
  }

  /** Adds words that are not in the library yet, in this order. Returns how many. */
  static async createMany(
    { phraseIds, tagNames }: FlashcardDto.Input.PostMany,
    userId: string,
  ): Promise<number> {
    const phrases = await db.query.phrasesTable.findMany({
      where: {
        id: { in: phraseIds },
        NOT: { flashcardsTable: { userId } },
      },
      columns: { id: true },
    })
    const isNew = new Set(mapProp(phrases, 'id'))
    const ids = [...new Set(phraseIds)].filter((id) => isNew.has(id))
    await FlashcardsService.addCards(ids, tagNames, userId)
    return ids.length
  }

  /** All or nothing: a card without directions could never be reviewed. */
  private static async addCards(
    phraseIds: number[],
    tagNames: string[] | undefined,
    userId: string,
    /** Those for new words by default. */
    skills?: Skill[],
  ): Promise<number[]> {
    const now = new Date()
    const tagIds = tagNames?.length
      ? mapProp(await TagsService.getByNames(tagNames, userId), 'id')
      : []

    return db.transaction((tx) => {
      const { newWordSkills } = SettingsService.get(userId, tx)
      return phraseIds.map((phraseId) => {
        const id = FlashcardsService.addCard(
          phraseId,
          userId,
          skills ?? newWordSkills,
          now,
          tx,
        )
        TagsService.linkTags(id, tagIds, tx)
        return id
      })
    })
  }

  /** Inside a transaction. The card has directions, or it could never be reviewed. */
  static addCard(
    phraseId: number,
    userId: string,
    skills: Skill[],
    now: Date,
    tx: DbExecutor,
  ): number {
    tx.insert(flashcardsTable)
      .values({ phraseId, userId, createdAt: now, updatedAt: now })
      .onConflictDoNothing()
      .run()
    const flashcard = tx
      .select({ id: flashcardsTable.id })
      .from(flashcardsTable)
      .where(
        and(
          eq(flashcardsTable.phraseId, phraseId),
          eq(flashcardsTable.userId, userId),
        ),
      )
      .get()
    if (!flashcard) throw new Error('The flashcard was not saved.')

    FsrsService.create(flashcard.id, tx, skills)
    PhraseMaintenance.restorePhrases(eq(phrasesTable.id, phraseId), tx)
    return flashcard.id
  }

  /**
   * Refuses to replace a note other than the one the user saw, and then returns that one.
   * Undefined if the user has no such card.
   */
  static saveNote(
    id: number,
    payload: FlashcardDto.Input.Note,
    userId: string,
  ): (SavedNote & { isSaved: boolean }) | undefined {
    const isOwn = and(
      eq(flashcardsTable.id, id),
      eq(flashcardsTable.userId, userId),
    )
    return db.transaction((tx) => {
      const current = tx
        .select({
          note: flashcardsTable.note,
          updatedAt: flashcardsTable.updatedAt,
        })
        .from(flashcardsTable)
        .where(isOwn)
        .get()
      if (!current) return undefined
      const note = cleanNote(payload.note)
      // also when it is sent again because only the answer got lost
      if (note === current.note) return { ...current, isSaved: true }
      if (cleanNote(payload.before) !== current.note)
        return { ...current, isSaved: false }
      // always later than before, even if the clock was set back
      const updatedAt = new Date(
        Math.max(Date.now(), current.updatedAt.getTime() + 1),
      )
      tx.update(flashcardsTable).set({ note, updatedAt }).where(isOwn).run()
      return { note, updatedAt, isSaved: true }
    })
  }

  /**
   * Removes cards with their schedules, history and tag assignments. Returns how many of
   * them were the user's.
   */
  static delete(ids: number[], userId: string): number {
    return db.transaction((tx) => {
      forgetKnown(ids, userId, tx)
      const removed = tx
        .delete(flashcardsTable)
        .where(isOwn(ids, userId))
        .returning({ id: flashcardsTable.id })
        .all()
      PhraseMaintenance.removeUnusedRetired(tx)
      return removed.length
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
}
