import { normalizePinyin } from '@/lib/dictionary/pinyin'
import db, { type DbExecutor } from '@/server/db/connection'
import {
  flashcardsTable,
  ORIGINAL_SOURCE,
  phrasesTable,
  phrasesToSegmentsTable,
} from '@/server/db/schema'
import { and, eq, notExists, sql, type SQL } from 'drizzle-orm'
import { unique } from 'radashi'
import type { PhraseDto } from './phrases.schema'

// Written out, because SQLite cannot use the index on retired phrases with a parameter.
const isRetired = sql`${phrasesTable.isRetired} = 1`

/** Corrects, deletes, retires and restores shared phrases. */
export abstract class PhraseMaintenance {
  /** Returns false if there is no such phrase. */
  static correctPhrase(
    key: string,
    { definitions, example, measureWord }: PhraseDto.Input.Correction,
  ): boolean {
    const changes: Partial<PhraseDto.Row.Create> = { isCorrected: true }
    if (definitions) {
      changes.definitions = unique(
        definitions.map((item) => item.trim()).filter(Boolean),
      )
      if (changes.definitions.length === 0) {
        throw new Error('A phrase needs at least one definition.')
      }
    }
    if (example !== undefined) {
      changes.exampleCharText = example?.charText ?? ''
      changes.examplePinyinText = example
        ? normalizePinyin(example.pinyinText)
        : ''
      changes.exampleTranslation = example?.translation ?? ''
    }
    if (measureWord !== undefined) changes.measureWord = measureWord

    const corrected = db
      .update(phrasesTable)
      .set(changes)
      .where(eq(phrasesTable.key, key))
      .returning({ id: phrasesTable.id })
      .all()
    return corrected.length > 0
  }

  /**
   * Removes an AI or custom phrase, or retires it while a flashcard or a longer
   * phrase uses it. Returns undefined if there is no such phrase.
   */
  static deletePhrase(key: string): 'removed' | 'retired' | undefined {
    return db.transaction((tx) => {
      const find = () =>
        tx
          .select({ source: phrasesTable.source })
          .from(phrasesTable)
          .where(eq(phrasesTable.key, key))
          .get()

      const phrase = find()
      if (!phrase) return undefined
      if (phrase.source === ORIGINAL_SOURCE) {
        throw new Error('Original entries cannot be deleted.')
      }

      tx.update(phrasesTable)
        .set({ isRetired: true })
        .where(eq(phrasesTable.key, key))
        .run()
      PhraseMaintenance.removeUnusedRetired(tx)
      return find() ? 'retired' : 'removed'
    })
  }

  /** Makes matching retired phrases normal entries again. */
  static restorePhrases(match: SQL, executor: DbExecutor = db) {
    executor
      .update(phrasesTable)
      .set({ isRetired: false })
      .where(and(match, isRetired))
      .run()
  }

  /**
   * Call after deleting anything that uses phrases, such as flashcards.
   * Synchronous, so it can run inside the same transaction.
   */
  static removeUnusedRetired(executor: DbExecutor = db) {
    let removed: unknown[]
    // Removing a phrase can free its own segments, so repeat until none is left.
    do {
      removed = executor
        .delete(phrasesTable)
        .where(
          and(
            isRetired,
            notExists(
              executor
                .select({ id: flashcardsTable.id })
                .from(flashcardsTable)
                .where(eq(flashcardsTable.phraseId, phrasesTable.id)),
            ),
            notExists(
              executor
                .select({ id: phrasesToSegmentsTable.segmentId })
                .from(phrasesToSegmentsTable)
                .where(eq(phrasesToSegmentsTable.segmentId, phrasesTable.id)),
            ),
          ),
        )
        .returning({ id: phrasesTable.id })
        .all()
    } while (removed.length > 0)
  }
}
