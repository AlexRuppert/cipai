import { SKILLS } from '@/lib/flashcard/directions'
import { knowledgeLevel } from '@/lib/flashcard/knowledge'
import db from '@/server/db/connection'
import { listed } from '@/server/db/listed'
import {
  flashcardDirectionsTable,
  flashcardsTable,
  knownPhrasesTable,
  phrasesTable,
} from '@/server/db/schema'
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  max,
  sql,
  type SQL,
  type SQLWrapper,
} from 'drizzle-orm'
import { union } from 'drizzle-orm/sqlite-core'

export interface LibraryWord {
  id: number
  charText: string
  pinyinText: string
  /** Answered at least once. */
  isReviewed: boolean
  /** The user said that they know it. */
  isMarked: boolean
  hasFlashcards: boolean
  /** How well the user can read it, as an index of `LEVEL_NAMES`; null without a flashcard. */
  level: number | null
}

const wordColumns = {
  id: phrasesTable.id,
  charText: phrasesTable.charText,
  pinyinText: phrasesTable.pinyinText,
}

/** The Hanzi of all words of the library, much faster than the words themselves. */
export function ownTexts(userId: string): { id: number; charText: string }[] {
  const ids = union(
    db
      .select({ id: flashcardsTable.phraseId })
      .from(flashcardsTable)
      .where(eq(flashcardsTable.userId, userId)),
    db
      .select({ id: knownPhrasesTable.phraseId })
      .from(knownPhrasesTable)
      .where(eq(knownPhrasesTable.userId, userId)),
  )
  return db
    .select({ id: phrasesTable.id, charText: phrasesTable.charText })
    .from(phrasesTable)
    .where(inArray(phrasesTable.id, ids))
    .all()
}

const directions = flashcardDirectionsTable
const isRead = inArray(
  directions.direction,
  SKILLS.find(({ name }) => name === 'Read')!.directions,
)
const weakest = (where?: SQL) =>
  sql`min(${directions.stability}) FILTER (WHERE ${and(gt(directions.reps, 0), where)})`

/**
 * The `levelOf` a word as a column for `toLevel`, in a query grouped by word: the stability
 * of its weakest reviewed answer in Read. Someone who turned Read off may still know the
 * word from listening. An excluded word keeps its level. In SQL, as a library has tens of thousands of answers.
 */
export const readStability = sql<number | null>`
  CASE WHEN max(${and(directions.isActive, isRead)})
    THEN ${weakest(and(directions.isActive, isRead))}
    WHEN max(${directions.isActive}) THEN ${weakest(eq(directions.isActive, true))}
    ELSE coalesce(${weakest(isRead)}, ${weakest()}) END`

export const toLevel = (stability: number | null) =>
  stability === null ? 0 : knowledgeLevel({ reps: 1, stability })

/**
 * The words of the library, or those of them with these ids: the best known first, then
 * those only marked as known.
 */
export function ownWords(userId: string, ids?: number[]): LibraryWord[] {
  const only = (column: SQLWrapper) => ids && inArray(column, listed(ids))
  // Before anything is joined, as there are several answers for each word. Grouped by the
  // id of the card instead of the phrase, SQLite would sort all of them first.
  const cards = db
    .select({
      id: flashcardsTable.id,
      phraseId: flashcardsTable.phraseId,
      reps: max(directions.reps).as('reps'),
      best: max(directions.stability).as('best'),
      stability: readStability.as('read_stability'),
    })
    .from(flashcardsTable)
    .innerJoin(directions, eq(directions.flashcardId, flashcardsTable.id))
    .where(
      and(eq(flashcardsTable.userId, userId), only(flashcardsTable.phraseId)),
    )
    .groupBy(flashcardsTable.phraseId)
    .as('cards')
  const withCards = db
    .select({
      ...wordColumns,
      reps: cards.reps,
      stability: cards.stability,
      markedId: knownPhrasesTable.phraseId,
    })
    .from(cards)
    .innerJoin(phrasesTable, eq(phrasesTable.id, cards.phraseId))
    .leftJoin(
      knownPhrasesTable,
      and(
        eq(knownPhrasesTable.userId, userId),
        eq(knownPhrasesTable.phraseId, cards.phraseId),
      ),
    )
    .orderBy(desc(cards.best), cards.id)
    .all()
  const onlyMarked = db
    .select(wordColumns)
    .from(knownPhrasesTable)
    .innerJoin(phrasesTable, eq(phrasesTable.id, knownPhrasesTable.phraseId))
    .leftJoin(
      flashcardsTable,
      and(
        eq(flashcardsTable.userId, userId),
        eq(flashcardsTable.phraseId, knownPhrasesTable.phraseId),
      ),
    )
    .where(
      and(
        eq(knownPhrasesTable.userId, userId),
        isNull(flashcardsTable.id),
        only(knownPhrasesTable.phraseId),
      ),
    )
    .orderBy(phrasesTable.rank)
    .all()
  return [
    ...withCards.map(({ reps, stability, markedId, ...word }) => ({
      ...word,
      isReviewed: (reps ?? 0) > 0,
      isMarked: markedId !== null,
      hasFlashcards: true,
      level: toLevel(stability),
    })),
    ...onlyMarked.map((word) => ({
      ...word,
      isReviewed: false,
      isMarked: true,
      hasFlashcards: false,
      level: null,
    })),
  ]
}
