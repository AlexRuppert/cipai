import type { ExportedWord } from '@/lib/transfer/anki'
import {
  SCHEDULE_MODEL,
  type BackupAnswer,
  type BackupDirection,
  type BackupEntry,
  type ServerBackup,
} from '@/lib/transfer/backup'
import db from '@/server/db/connection'
import {
  flashcardDirectionsTable,
  flashcardReviewLogsTable,
  flashcardsTable,
  knownPhrasesTable,
  ORIGINAL_SOURCE,
  phrasesTable,
  phrasesToSegmentsTable,
  skippedPhrasesTable,
} from '@/server/db/schema'
import { asc, eq, getColumns } from 'drizzle-orm'
import { pick } from 'radashi'
import { mapProp } from '../collection'
import { GrammarSentencesService } from '../grammar/grammar-sentences.service'
import { GrammarService } from '../grammar/grammar.service'
import { TrainingService } from '../training/training.service'
import { ReaderTextsService } from '../reader/reader-texts.service'
import { TagsService } from '../tags/tags.service'
import { WordListsService } from '../word-lists/word-lists.service'
import type { FlashcardDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'

type Phrase = typeof phrasesTable.$inferSelect

const describePhrase = (phrase: Phrase) => ({
  charText: phrase.charText,
  pinyinText: phrase.pinyinText,
  definitions: phrase.definitions,
  ...(phrase.exampleCharText && {
    example: {
      charText: phrase.exampleCharText,
      pinyinText: phrase.examplePinyinText ?? '',
      translation: phrase.exampleTranslation ?? '',
    },
  }),
})

const toEntry = (phrase: Phrase): BackupEntry => ({
  ...describePhrase(phrase),
  measureWord: phrase.measureWord,
  source: phrase.source,
})

// Each field is named, so that the file stays the same when a column is renamed.
const toDirection = (
  row: typeof flashcardDirectionsTable.$inferSelect,
  history: BackupAnswer[],
): BackupDirection => ({
  direction: row.direction,
  isActive: row.isActive,
  schedule: {
    model: SCHEDULE_MODEL,
    due: row.due,
    stability: row.stability,
    stabilityFast: row.stabilityFast,
    difficulty: row.difficulty,
    scheduledDays: row.scheduledDays,
    learningSteps: row.learningSteps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state,
    lastReview: row.lastReview,
  },
  history,
})

/** The user's own data, to keep outside of the app. */
export abstract class ExportService {
  /** The words that fit a text and a filter, in the given order. */
  static async words(
    { sort, ...cards }: FlashcardDto.Input.Export,
    userId: string,
  ): Promise<ExportedWord[]> {
    const found = await FlashcardsService.find(userId, cards, sort)
    const rows = await ExportService.ownCards(userId)
    const byId = new Map(rows.map((row) => [row.id, row]))
    return found.flatMap(({ id }) => {
      const row = byId.get(id)
      if (!row?.phrasesTable) return []
      return {
        ...describePhrase(row.phrasesTable),
        note: row.note,
        tags: mapProp(row.tagsTable, 'name'),
      }
    })
  }

  private static ownCards(userId: string) {
    return db.query.flashcardsTable.findMany({
      where: { userId },
      with: { phrasesTable: true, tagsTable: true },
      orderBy: { id: 'asc' },
    })
  }

  /** The answers of each direction, the oldest first. */
  private static answers(userId: string) {
    const rows = db
      .select({
        directionId: flashcardReviewLogsTable.flashcardDirectionId,
        rating: flashcardReviewLogsTable.rating,
        reviewedAt: flashcardReviewLogsTable.reviewedAt,
        elapsedDays: flashcardReviewLogsTable.elapsedDays,
        scheduledDays: flashcardReviewLogsTable.scheduledDays,
        state: flashcardReviewLogsTable.state,
        stateAfter: flashcardReviewLogsTable.stateAfter,
      })
      .from(flashcardReviewLogsTable)
      .innerJoin(
        flashcardDirectionsTable,
        eq(
          flashcardReviewLogsTable.flashcardDirectionId,
          flashcardDirectionsTable.id,
        ),
      )
      .innerJoin(
        flashcardsTable,
        eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
      )
      .where(eq(flashcardsTable.userId, userId))
      .orderBy(asc(flashcardReviewLogsTable.id))
      .all()
    const answers = new Map<number, BackupAnswer[]>()
    for (const { directionId, ...answer } of rows) {
      const all = answers.get(directionId)
      if (all) all.push(answer)
      else answers.set(directionId, [answer])
    }
    return answers
  }

  /** The parts of the user's words that no seed can bring back, in their order. */
  private static segments(userId: string) {
    const rows = db
      .select({
        phraseId: phrasesToSegmentsTable.phraseId,
        pos: phrasesToSegmentsTable.pos,
        segment: getColumns(phrasesTable),
      })
      .from(phrasesToSegmentsTable)
      .innerJoin(
        flashcardsTable,
        eq(flashcardsTable.phraseId, phrasesToSegmentsTable.phraseId),
      )
      .innerJoin(
        phrasesTable,
        eq(phrasesToSegmentsTable.segmentId, phrasesTable.id),
      )
      .where(eq(flashcardsTable.userId, userId))
      .orderBy(asc(phrasesToSegmentsTable.order))
      .all()
    return Map.groupBy(rows, ({ phraseId }) => phraseId)
  }

  /**
   * Everything the user learned and collected, without ids, which mean nothing elsewhere.
   * Settings are left out, and what only undo needs.
   */
  static async backup(userId: string): Promise<ServerBackup> {
    const directions = Map.groupBy(
      db
        .select(getColumns(flashcardDirectionsTable))
        .from(flashcardDirectionsTable)
        .innerJoin(
          flashcardsTable,
          eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
        )
        .where(eq(flashcardsTable.userId, userId))
        .all(),
      ({ flashcardId }) => flashcardId,
    )
    const answers = ExportService.answers(userId)
    const segments = ExportService.segments(userId)
    const known = db
      .select({
        id: phrasesTable.id,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
      })
      .from(knownPhrasesTable)
      .innerJoin(phrasesTable, eq(knownPhrasesTable.phraseId, phrasesTable.id))
      .where(eq(knownPhrasesTable.userId, userId))
      .all()
    const knownIds = new Set(mapProp(known, 'id'))
    const cards = await ExportService.ownCards(userId)
    const inLibrary = new Set(mapProp(cards, 'phraseId'))
    const tags = await TagsService.all({}, userId)

    return {
      tags: tags.map((tag) => pick(tag, ['name', 'color', 'emoji'])),
      words: cards.flatMap(({ phrasesTable: phrase, ...card }) =>
        phrase
          ? {
              ...toEntry(phrase),
              ...(phrase.source !== ORIGINAL_SOURCE && {
                segments: (segments.get(phrase.id) ?? []).map(
                  ({ segment, pos }) => ({ ...toEntry(segment), pos }),
                ),
              }),
              note: card.note,
              noteChangedAt: card.updatedAt,
              addedAt: card.createdAt,
              tags: mapProp(card.tagsTable, 'name'),
              isKnown: knownIds.has(phrase.id),
              directions: (directions.get(card.id) ?? []).map((row) =>
                toDirection(row, answers.get(row.id) ?? []),
              ),
            }
          : [],
      ),
      knownWords: known
        .filter(({ id }) => !inLibrary.has(id))
        .map((word) => pick(word, ['charText', 'pinyinText'])),
      texts: ReaderTextsService.contents(userId),
      lists: WordListsService.contents(userId),
      grammar: GrammarService.states(userId).map(({ id, state }) => ({
        point: id,
        state,
      })),
      grammarSentences: GrammarSentencesService.contents(userId),
      training: TrainingService.all(userId),
      skippedWords: db
        .select({
          charText: phrasesTable.charText,
          pinyinText: phrasesTable.pinyinText,
          until: skippedPhrasesTable.until,
        })
        .from(skippedPhrasesTable)
        .innerJoin(
          phrasesTable,
          eq(skippedPhrasesTable.phraseId, phrasesTable.id),
        )
        .where(eq(skippedPhrasesTable.userId, userId))
        .all(),
    }
  }
}
