import type { ExportedWord } from '@/lib/transfer/anki'
import db from '@/server/db/connection'
import {
  flashcardDirectionsTable,
  flashcardReviewLogsTable,
  flashcardsTable,
  knownPhrasesTable,
  phrasesTable,
  skippedPhrasesTable,
} from '@/server/db/schema'
import { asc, eq, getColumns } from 'drizzle-orm'
import { omit } from 'radashi'
import { mapProp } from '../collection'
import { ReaderTextsService } from '../reader/reader-texts.service'
import { SettingsService } from '../settings/settings.service'
import { TagsService } from '../tags/tags.service'
import type { FlashcardDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'

/** Raise it when the content of a backup changes. */
const BACKUP_VERSION = 2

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

/** The user's own data, to keep outside of the app. */
export abstract class ExportService {
  /** The words that fit a text and a filter, in the given order. */
  static async words(
    { sort, ...cards }: FlashcardDto.Input.ExportQuery,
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

  /**
   * Everything stored for the user, without ids, which mean nothing elsewhere. Only what
   * undo needs is left out.
   */
  static async backup(userId: string) {
    const isOwnCard = eq(flashcardsTable.userId, userId)
    const directions = Map.groupBy(
      db
        .select(getColumns(flashcardDirectionsTable))
        .from(flashcardDirectionsTable)
        .innerJoin(
          flashcardsTable,
          eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
        )
        .where(isOwnCard)
        .all(),
      ({ flashcardId }) => flashcardId,
    )
    const { scheduleBefore: _, ...logColumns } = getColumns(
      flashcardReviewLogsTable,
    )
    const answers = Map.groupBy(
      db
        .select(logColumns)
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
        .where(isOwnCard)
        .orderBy(asc(flashcardReviewLogsTable.id))
        .all(),
      ({ flashcardDirectionId }) => flashcardDirectionId,
    )
    const cards = await ExportService.ownCards(userId)
    const tags = await TagsService.all({}, userId)

    return {
      format: 'cipai-backup',
      version: BACKUP_VERSION,
      createdAt: new Date(),
      settings: SettingsService.get(userId),
      tags: tags.map((tag) => omit(tag, ['id'])),
      words: cards.flatMap(({ phrasesTable: phrase, ...card }) =>
        phrase
          ? {
              ...describePhrase(phrase),
              measureWord: phrase.measureWord,
              source: phrase.source,
              note: card.note,
              noteChangedAt: card.updatedAt,
              addedAt: card.createdAt,
              tags: mapProp(card.tagsTable, 'name'),
              directions: (directions.get(card.id) ?? []).map((direction) => ({
                ...omit(direction, ['id', 'flashcardId', 'revokedAt']),
                history: (answers.get(direction.id) ?? []).map((answer) =>
                  omit(answer, ['id', 'flashcardDirectionId']),
                ),
              })),
            }
          : [],
      ),
      knownWords: db
        .select({
          charText: phrasesTable.charText,
          pinyinText: phrasesTable.pinyinText,
        })
        .from(knownPhrasesTable)
        .innerJoin(
          phrasesTable,
          eq(knownPhrasesTable.phraseId, phrasesTable.id),
        )
        .where(eq(knownPhrasesTable.userId, userId))
        .all(),
      texts: ReaderTextsService.contents(userId).map((text) =>
        omit(text, ['id']),
      ),
      skippedSuggestions: db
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
