import {
  cleanCorrection,
  contentOf,
  FIELDS,
  isSameField,
  type Correction,
  type EntryContent,
} from '@/lib/dictionary/entry-content'
import {
  cleanExplanation,
  type Explanation,
} from '@/lib/dictionary/explanation'
import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import db, { type DbExecutor } from '@/server/db/connection'
import {
  AI_SOURCE,
  flashcardsTable,
  ORIGINAL_SOURCE,
  phrasesTable,
  phrasesToSegmentsTable,
} from '@/server/db/schema'
import { and, eq, notExists, sql, type SQL } from 'drizzle-orm'
import type { PhraseDto } from './phrases.schema'

// Written out, because SQLite cannot use the index on retired phrases with a parameter.
const isRetired = sql`${phrasesTable.isRetired} = 1`

/** Corrects, deletes, retires and restores shared phrases. */
export abstract class PhraseMaintenance {
  /** Returns false if there is no such phrase. */
  static correctPhrase(
    key: string,
    correction: Correction,
    executor: DbExecutor = db,
  ): boolean {
    const { definitions, example, measureWord } = cleanCorrection(correction)
    const changes: Partial<PhraseDto.Row.Create> = { isCorrected: true }
    if (definitions) {
      if (definitions.length === 0) {
        throw new Error('A phrase needs at least one definition.')
      }
      changes.definitions = definitions
    }
    if (example !== undefined) {
      changes.exampleCharText = example?.charText ?? ''
      changes.examplePinyinText = example?.pinyinText ?? ''
      changes.exampleTranslation = example?.translation ?? ''
    }
    if (measureWord !== undefined) changes.measureWord = measureWord

    const corrected = executor
      .update(phrasesTable)
      .set(changes)
      .where(eq(phrasesTable.key, key))
      .returning({ id: phrasesTable.id })
      .all()
    return corrected.length > 0
  }

  /**
   * For users, who may correct AI entries only. Refused as a conflict if a field to change
   * is no longer as the user saw it; changes of other fields by somebody else stay.
   */
  static correctAiPhrase(
    key: string,
    from: EntryContent,
    correction: Correction,
  ): 'corrected' | 'not-found' | 'not-ai' | 'conflict' {
    const seen = contentOf(from)
    const wanted = cleanCorrection(correction)
    return db.transaction((tx) => {
      const phrase = tx
        .select({
          source: phrasesTable.source,
          definitions: phrasesTable.definitions,
          measureWord: phrasesTable.measureWord,
          charText: phrasesTable.exampleCharText,
          pinyinText: phrasesTable.examplePinyinText,
          translation: phrasesTable.exampleTranslation,
        })
        .from(phrasesTable)
        .where(eq(phrasesTable.key, key))
        .get()
      if (!phrase) return 'not-found'
      if (phrase.source !== AI_SOURCE) return 'not-ai'

      const current = contentOf({
        ...phrase,
        example: {
          charText: phrase.charText ?? '',
          pinyinText: phrase.pinyinText ?? '',
          translation: phrase.translation ?? '',
        },
      })
      // what is already as wanted needs no change, for example after a lost response
      const changed = FIELDS.filter(
        (field) =>
          wanted[field] !== undefined && !isSameField(current, wanted, field),
      )
      if (changed.some((field) => !isSameField(current, seen, field)))
        return 'conflict'
      if (changed.length) PhraseMaintenance.correctPhrase(key, wanted, tx)
      return 'corrected'
    })
  }

  /**
   * Replaces the explanation, deletes it with `null`, or keeps it with `undefined`. What AI adds fills only what the
   * entry lacks; the entry then counts as an AI entry, so that every user can correct it.
   * Returns false if there is no such phrase.
   */
  static saveExplanation(
    key: string,
    explanation: Explanation | null | undefined,
    additions: Pick<Correction, 'example' | 'measureWord'> = {},
  ): boolean {
    const { example, measureWord } = cleanCorrection(additions)
    return db.transaction((tx) => {
      const phrase = tx
        .select({
          exampleCharText: phrasesTable.exampleCharText,
          measureWord: phrasesTable.measureWord,
        })
        .from(phrasesTable)
        .where(eq(phrasesTable.key, key))
        .get()
      if (!phrase) return false

      const filled: Partial<PhraseDto.Row.Create> = {
        ...(example &&
          !phrase.exampleCharText && {
            exampleCharText: example.charText,
            examplePinyinText: example.pinyinText,
            exampleTranslation: example.translation,
          }),
        ...(measureWord && !phrase.measureWord && { measureWord }),
      }
      if (explanation === undefined && !Object.keys(filled).length) return true
      tx.update(phrasesTable)
        .set({
          explanation: explanation && cleanExplanation(explanation),
          ...filled,
          ...(Object.keys(filled).length > 0 && { source: AI_SOURCE }),
        })
        .where(eq(phrasesTable.key, key))
        .run()
      return true
    })
  }

  /**
   * Replaces what AI says about the example, or deletes it with `null`. Returns false if there is
   * no such phrase or its example is another one by now.
   */
  static saveExampleExplanation(
    key: string,
    sentence: string,
    explanation: SentenceExplanation | null,
  ): boolean {
    const saved = db
      .update(phrasesTable)
      .set({ exampleExplanation: explanation && { ...explanation, sentence } })
      .where(
        and(
          eq(phrasesTable.key, key),
          eq(phrasesTable.exampleCharText, sentence),
        ),
      )
      .returning({ id: phrasesTable.id })
      .all()
    return saved.length > 0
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
