import db from '@/server/db/connection'
import {
  AI_SOURCE,
  flashcardDirectionsTable,
  flashcardsTable,
  flashcardsToTagsTable,
  phrasesTable,
} from '@/server/db/schema'
import type { Skill } from '@/lib/flashcard/directions'
import {
  isFiltered,
  matchesFilter,
  sortCards,
  type CardOutline,
  type Sort,
} from '@/lib/flashcard/filter'
import { nextDue } from '@/lib/flashcard/knowledge'
import { matchesNote } from '@/lib/flashcard/notes'
import { PAGE_SIZE } from '@/lib/flashcard/pages'
import { mainFirst } from '@/lib/dictionary/meanings'
import { hardKey } from '@/lib/walking/words'
import { shortMeaning, type TaggableWord } from '@/lib/tags/tagging'
import { addDays } from 'date-fns'
import { count, getColumns, max, notExists } from 'drizzle-orm'
import { and, desc, eq, isNotNull } from 'drizzle-orm/sqlite-core/expressions'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import { SettingsService } from '../settings/settings.service'
import { TrainingService } from '../training/training.service'
import { WordListsService } from '../word-lists/word-lists.service'
import type { FlashcardDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'

/** Which cards of the user to show, and in which order. */
export abstract class LibraryService {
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
      excluded: LibraryService.countExcluded(userId),
    })
    if (isWholeLibrary) return page(LibraryService.newestFirst(userId))
    const found = await LibraryService.find(
      userId,
      { phraseQuery, ...filter },
      sort,
    )
    return {
      ...(await page(found)),
      due: LibraryService.dueBy(found, new Date(), filter.skill).length,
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
          ...LibraryService.searchNotes(phraseQuery, userId),
        ])
      : null
    const chosen = ids && new Set(ids)
    const cards = LibraryService.outlines(userId).filter(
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
    const hard = TrainingService.hardWords(userId)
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
          rank: phrasesTable.rank,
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
            isHard: hard.has(hardKey({ charText, pinyinText: card.pinyin })),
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
    const found = await LibraryService.find(userId, query)
    const phrases = new Map(
      db
        .select({
          id: flashcardsTable.id,
          charText: phrasesTable.charText,
          pinyinText: phrasesTable.pinyinText,
          definitions: phrasesTable.definitions,
          explanation: phrasesTable.explanation,
        })
        .from(flashcardsTable)
        .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
        .where(eq(flashcardsTable.userId, userId))
        .all()
        .map(({ id, definitions, explanation, ...phrase }) => [
          id,
          {
            ...phrase,
            meaning: shortMeaning(mainFirst({ definitions, explanation })),
          },
        ]),
    )
    return found.flatMap(({ id, tagIds }) => {
      const phrase = phrases.get(id)
      return phrase ? [{ id, ...phrase, tagIds }] : []
    })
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
    const cards = await LibraryService.find(userId, filter, 'due')
    const scheduled = LibraryService.dueBy(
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
      due: LibraryService.dueBy(scheduled, now, filter.skill).length,
      now,
      lastAnswer: LibraryService.lastAnswer(userId),
    }
  }
}
