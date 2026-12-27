import db, { type DbExecutor } from '@/server/db/connection'
import { listed } from '@/server/db/listed'
import {
  AI_SOURCE,
  flashcardDirectionsTable,
  flashcardReviewLogsTable,
  flashcardsTable,
  flashcardsToTagsTable,
  knownPhrasesTable,
  phrasesTable,
} from '@/server/db/schema'
import type { DbQueryResultRelations } from '@/server/db/query-types'
import { presentKeysFor } from '@/server/db/query-types'
import {
  PhrasesService,
  withSegments,
} from '../dictionary/phrases/phrases.service'
import { PhraseMaintenance } from '../dictionary/phrases/phraseMaintenance'
import { FsrsService } from '../fsrs/fsrs.service'
import { SettingsService } from '../settings/settings.service'
import { TagsService } from '../tags/tags.service'
import { WordListsService } from '../word-lists/word-lists.service'
import type { RetentionLevel } from '@/lib/settings/user-settings'
import { mapProp } from '../collection'
import type { FlashcardDirectionsDto } from '../fsrs/fsrs.schema'
import { PAGE_SIZE } from '@/lib/flashcard/pages'
import type { FlashcardDto } from './flashcards.schema'
import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
} from 'drizzle-orm/sqlite-core/expressions'
import { count, getColumns, max, notExists } from 'drizzle-orm'
import { inPractice, isLocked, type Skill } from '@/lib/flashcard/directions'
import {
  isFiltered,
  matchesFilter,
  sortCards,
  type CardOutline,
  type Sort,
} from '@/lib/flashcard/filter'
import { changeSkills, NEXT_SKILL_AFTER_DAYS } from '@/lib/flashcard/skills'
import { nextDue } from '@/lib/flashcard/knowledge'
import { cleanNote, matchesNote, type SavedNote } from '@/lib/flashcard/notes'
import { shortMeaning, type TaggableWord } from '@/lib/tags/tagging'
import { addDays } from 'date-fns'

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

/**
 * Whether the answer was given before the user took one back or reset the word, perhaps on
 * another device. It then arrived late, or again because its confirmation got lost.
 */
const isRevoked = (
  { revokedAt }: FlashcardDirectionsDto.Row.Select,
  givenAt: Date,
) => !!revokedAt && givenAt < revokedAt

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

  static async all(
    {
      offset = 0,
      limit = PAGE_SIZE,
      sort = 'added',
      phraseQuery,
      ...filter
    }: FlashcardDto.Input.Query,
    userId: string,
  ): Promise<FlashcardDto.Output.Page> {
    const isWholeLibrary =
      sort === 'added' && !phraseQuery?.trim() && !isFiltered(filter)
    const page = async (cards: { id: number }[]) => ({
      items: await FlashcardsService.load(
        cards.slice(offset, offset + limit),
        userId,
      ),
      total: cards.length,
      excluded: FlashcardsService.countExcluded(userId),
    })
    if (isWholeLibrary) return page(FlashcardsService.newestFirst(userId))
    const found = await FlashcardsService.find(
      userId,
      { phraseQuery, ...filter },
      sort,
    )
    return {
      ...(await page(found)),
      due: FlashcardsService.dueBy(found, new Date(), filter.skill).length,
    }
  }

  /** The same as `find` without conditions, but fast, as this opens the library. */
  private static newestFirst(userId: string) {
    return db
      .select({ id: flashcardsTable.id })
      .from(flashcardsTable)
      .where(eq(flashcardsTable.userId, userId))
      .orderBy(desc(flashcardsTable.createdAt), desc(flashcardsTable.id))
      .all()
  }

  private static countExcluded(userId: string): number {
    const active = db
      .select({ id: flashcardDirectionsTable.id })
      .from(flashcardDirectionsTable)
      .where(
        and(
          eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
          eq(flashcardDirectionsTable.isActive, true),
        ),
      )
    const row = db
      .select({ words: count() })
      .from(flashcardsTable)
      .where(and(eq(flashcardsTable.userId, userId), notExists(active)))
      .get()
    return row?.words ?? 0
  }

  /**
   * The user's cards that fit a text and a filter, in the given order, for anything that
   * works with a part of the library. Reads only what this needs; get the complete cards
   * of a page with `load`.
   */
  static async find(
    userId: string,
    { phraseQuery, ids, ...filter }: FlashcardDto.Input.Cards = {},
    sort: Sort = 'added',
  ): Promise<CardOutline[]> {
    const phraseIds = phraseQuery?.trim()
      ? new Set([
          ...PhrasesService.searchLibrary(phraseQuery, userId),
          ...FlashcardsService.searchNotes(phraseQuery, userId),
        ])
      : null
    const chosen = ids && new Set(ids)
    const cards = FlashcardsService.outlines(userId).filter(
      ({ phraseId, ...card }) =>
        (!chosen || chosen.has(card.id)) &&
        (!phraseIds || phraseIds.has(phraseId)) &&
        matchesFilter(card, filter),
    )
    return sortCards(cards, sort, filter.skill)
  }

  /** The phrase of each card of the user, by the id of the card. */
  static phraseIds(userId: string): Map<number, number> {
    const rows = db
      .select({ id: flashcardsTable.id, phraseId: flashcardsTable.phraseId })
      .from(flashcardsTable)
      .where(eq(flashcardsTable.userId, userId))
      .all()
    return new Map(rows.map(({ id, phraseId }) => [id, phraseId]))
  }

  /** The phrases whose note, written by this user, matches. */
  private static searchNotes(query: string, userId: string): number[] {
    return db
      .select({
        phraseId: flashcardsTable.phraseId,
        note: flashcardsTable.note,
      })
      .from(flashcardsTable)
      .where(
        and(
          eq(flashcardsTable.userId, userId),
          isNotNull(flashcardsTable.note),
        ),
      )
      .all()
      .filter(({ note }) => matchesNote(note ?? '', query))
      .map(({ phraseId }) => phraseId)
  }

  static dueBy(cards: CardOutline[], until: Date, skill?: Skill) {
    return cards.filter(({ directions }) => {
      const due = nextDue(directions, skill)
      return due && due <= until
    })
  }

  private static lastAnswer(userId: string): Date | null {
    const row = db
      .select({ at: max(flashcardDirectionsTable.lastReview) })
      .from(flashcardDirectionsTable)
      .innerJoin(
        flashcardsTable,
        eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
      )
      .where(eq(flashcardsTable.userId, userId))
      .get()
    return row?.at ?? null
  }

  private static outlines(userId: string) {
    const isOwn = eq(flashcardsTable.userId, userId)
    const listIdsOf = WordListsService.createLookup(userId)
    const cards = new Map(
      db
        .select({
          id: flashcardsTable.id,
          phraseId: flashcardsTable.phraseId,
          createdAt: flashcardsTable.createdAt,
          charText: phrasesTable.charText,
          pinyin: phrasesTable.pinyinText,
          source: phrasesTable.source,
          hsk: phrasesTable.hsk,
        })
        .from(flashcardsTable)
        .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
        .where(isOwn)
        .all()
        .map(({ source, charText, ...card }) => [
          card.id,
          {
            ...card,
            isAi: source === AI_SOURCE,
            tagIds: [] as number[],
            listIds: listIdsOf({ charText, pinyinText: card.pinyin }),
            directions: [] as CardOutline['directions'],
          },
        ]),
    )
    const directions = db
      .select({
        flashcardId: flashcardDirectionsTable.flashcardId,
        direction: flashcardDirectionsTable.direction,
        isActive: flashcardDirectionsTable.isActive,
        due: flashcardDirectionsTable.due,
        stability: flashcardDirectionsTable.stability,
        difficulty: flashcardDirectionsTable.difficulty,
        reps: flashcardDirectionsTable.reps,
        lapses: flashcardDirectionsTable.lapses,
        state: flashcardDirectionsTable.state,
        lastReview: flashcardDirectionsTable.lastReview,
      })
      .from(flashcardDirectionsTable)
      .innerJoin(
        flashcardsTable,
        eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
      )
      .where(isOwn)
      .all()
    for (const direction of directions) {
      cards.get(direction.flashcardId)?.directions.push(direction)
    }
    const tags = db
      .select(getColumns(flashcardsToTagsTable))
      .from(flashcardsToTagsTable)
      .innerJoin(
        flashcardsTable,
        eq(flashcardsToTagsTable.flashcardId, flashcardsTable.id),
      )
      .where(isOwn)
      .all()
    for (const { flashcardId, tagId } of tags) {
      cards.get(flashcardId)?.tagIds.push(tagId)
    }
    return [...cards.values()]
  }

  /** Only what AI needs to choose tags for the words that fit. */
  static async forTagging(
    query: FlashcardDto.Input.Cards,
    userId: string,
  ): Promise<TaggableWord[]> {
    const found = await FlashcardsService.find(userId, query)
    const phrases = new Map(
      db
        .select({
          id: flashcardsTable.id,
          charText: phrasesTable.charText,
          pinyinText: phrasesTable.pinyinText,
          definitions: phrasesTable.definitions,
        })
        .from(flashcardsTable)
        .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
        .where(eq(flashcardsTable.userId, userId))
        .all()
        .map(({ id, definitions, ...phrase }) => [
          id,
          { ...phrase, meaning: shortMeaning(definitions) },
        ]),
    )
    return found.flatMap(({ id, tagIds }) => {
      const phrase = phrases.get(id)
      return phrase ? [{ id, ...phrase, tagIds }] : []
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

  private static addCard(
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
   * Adds words that the user knows already, as if each had just passed its first review.
   * Words that are in the library stay as they are. Call it inside a transaction.
   */
  static addKnown(phraseIds: number[], userId: string, now = new Date()) {
    const owned = new Set(
      mapProp(FlashcardsService.cardsOf(phraseIds, userId), 'phraseId'),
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
      const asked = inPractice(FlashcardsService.ownDirections(id, userId, db))
      FlashcardsService.review(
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
    for (const card of FlashcardsService.cardsOf(phraseIds, userId)) {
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

  /** The user no longer knows the words of these cards, or starts over with them. */
  private static forgetKnown(ids: number[], userId: string, tx: DbExecutor) {
    const phraseIds = tx
      .select({ id: flashcardsTable.phraseId })
      .from(flashcardsTable)
      .where(FlashcardsService.isOwn(ids, userId))
    tx.delete(knownPhrasesTable)
      .where(
        and(
          eq(knownPhrasesTable.userId, userId),
          inArray(knownPhrasesTable.phraseId, phraseIds),
        ),
      )
      .run()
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
          row?.isActive &&
          !isLocked(row, rows) &&
          isUnchanged(row, answer) &&
          !isRevoked(row, now)
        return canReview ? [{ row, rating: answer.rating }] : []
      })
      const directions = new Set(reviews.map(({ row }) => row.id))
      if (directions.size !== ratings.length) return 'conflict'

      if (ratings.some(({ rating }) => rating === 'again')) {
        FlashcardsService.forgetKnown([id], userId, tx)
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
        const rows = FlashcardsService.ownDirections(id, userId, tx)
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

  private static isOwn(ids: number[], userId: string) {
    return and(
      eq(flashcardsTable.userId, userId),
      inArray(flashcardsTable.id, listed(ids)),
    )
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
        .where(FlashcardsService.isOwn(ids, userId))
        .all()
      if (!rows.length) return 0
      FlashcardsService.forgetKnown(ids, userId, tx)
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

  /**
   * Removes cards with their schedules, history and tag assignments. Returns how many of
   * them were the user's.
   */
  static delete(ids: number[], userId: string): number {
    return db.transaction((tx) => {
      FlashcardsService.forgetKnown(ids, userId, tx)
      const removed = tx
        .delete(flashcardsTable)
        .where(FlashcardsService.isOwn(ids, userId))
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

  static async getScheduled(
    userId: string,
    dueInDays = 2,
    /** Without a limit all of them, which a review session needs. */
    {
      offset = 0,
      limit = Infinity,
      intervals = true,
      ...filter
    }: Omit<FlashcardDto.Input.ScheduledQuery, 'dueInDays'> = {},
  ): Promise<FlashcardDto.Output.ScheduledPage> {
    const now = new Date()
    const cards = await FlashcardsService.find(userId, filter, 'due')
    const scheduled = FlashcardsService.dueBy(
      cards,
      addDays(now, dueInDays),
      filter.skill,
    )
    const flashcards = await FlashcardsService.load(
      scheduled.slice(offset, offset + limit),
      userId,
    )
    const { retention } = SettingsService.get(userId)
    return {
      items: intervals
        ? flashcards.map((flashcard) =>
            FlashcardsService.withIntervals(flashcard, now, retention),
          )
        : flashcards,
      total: scheduled.length,
      due: FlashcardsService.dueBy(scheduled, now, filter.skill).length,
      now,
      lastAnswer: FlashcardsService.lastAnswer(userId),
    }
  }
}
