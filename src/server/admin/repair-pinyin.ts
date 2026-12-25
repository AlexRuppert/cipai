import db, { type DbExecutor } from '@/server/db/connection'
import {
  characterComponentsTable,
  charactersTable,
  flashcardsTable,
  knownPhrasesTable,
  ORIGINAL_SOURCE,
  phrasesTable,
  phrasesToSegmentsTable,
  readerTextWordsTable,
  skippedPhrasesTable,
} from '@/server/db/schema'
import { eq, like, or } from 'drizzle-orm'

/**
 * What earlier versions stored for ü: "lu54" for lü4 and "lu5e4" for lüe4. A neutral
 * "lu5" followed by a syllable such as "er2" does not match.
 */
const BROKEN_UMLAUT = /([ln])u5(?=[1-5]|e[1-5])/g

const repair = (text: string) => text.replace(BROKEN_UMLAUT, '$1v')

/** Everything whose rows would disappear together with a phrase. */
const USES = [
  { table: flashcardsTable, column: flashcardsTable.phraseId },
  { table: phrasesToSegmentsTable, column: phrasesToSegmentsTable.segmentId },
  { table: knownPhrasesTable, column: knownPhrasesTable.phraseId },
  { table: skippedPhrasesTable, column: skippedPhrasesTable.phraseId },
  { table: readerTextWordsTable, column: readerTextWordsTable.phraseId },
]

const isUsed = (executor: DbExecutor, phraseId: number) =>
  USES.some(({ table, column }) =>
    executor
      .select({ id: column })
      .from(table)
      .where(eq(column, phraseId))
      .get(),
  )

/**
 * Corrects the pinyin of entries saved with a broken ü, keeping their ids and so all
 * flashcards. If the correct form already exists, an unused original entry is removed; any
 * other stays unchanged and is returned as skipped.
 * Safe to run again.
 */
export function repairUmlautPinyin() {
  return db.transaction((tx) => {
    let repaired = 0
    const removed: string[] = []
    const skipped: string[] = []

    const phrases = tx
      .select()
      .from(phrasesTable)
      .where(
        or(
          like(phrasesTable.pinyinText, '%u5%'),
          like(phrasesTable.examplePinyinText, '%u5%'),
        ),
      )
      .all()
    for (const row of phrases) {
      const pinyinText = repair(row.pinyinText)
      const examplePinyinText =
        row.examplePinyinText && repair(row.examplePinyinText)
      if (
        pinyinText === row.pinyinText &&
        examplePinyinText === row.examplePinyinText
      ) {
        continue
      }
      const key = repair(row.key)
      const isTaken =
        key !== row.key &&
        tx.select().from(phrasesTable).where(eq(phrasesTable.key, key)).get()
      if (isTaken) {
        if (
          row.source === ORIGINAL_SOURCE &&
          !row.isCorrected &&
          !isUsed(tx, row.id)
        ) {
          tx.delete(phrasesTable).where(eq(phrasesTable.id, row.id)).run()
          removed.push(row.key)
        } else {
          skipped.push(row.key)
        }
        continue
      }
      tx.update(phrasesTable)
        .set({
          key,
          pinyinText,
          examplePinyinText,
          ...(pinyinText !== row.pinyinText && {
            pinyinTextNoTones: pinyinText.replaceAll(/\d+/g, ''),
          }),
        })
        .where(eq(phrasesTable.id, row.id))
        .run()
      repaired++
    }

    const characters = tx
      .select()
      .from(charactersTable)
      .where(like(charactersTable.pinyin, '%u5%'))
      .all()
    for (const row of characters) {
      const pinyin = repair(row.pinyin)
      if (pinyin === row.pinyin) continue
      const key = repair(row.key)
      if (
        tx
          .select()
          .from(charactersTable)
          .where(eq(charactersTable.key, key))
          .get()
      ) {
        // nothing refers to a character by its id
        tx.delete(charactersTable).where(eq(charactersTable.id, row.id)).run()
        removed.push(row.key)
        continue
      }
      tx.update(charactersTable)
        .set({ key, pinyin })
        .where(eq(charactersTable.id, row.id))
        .run()
      repaired++
    }

    const components = tx
      .select()
      .from(characterComponentsTable)
      .where(like(characterComponentsTable.pinyin, '%u5%'))
      .all()
    for (const row of components) {
      const pinyin = repair(row.pinyin)
      if (pinyin === row.pinyin) continue
      tx.update(characterComponentsTable)
        .set({ pinyin })
        .where(eq(characterComponentsTable.id, row.id))
        .run()
      repaired++
    }

    return { repaired, removed, skipped }
  })
}
