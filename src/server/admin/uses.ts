import type { DbExecutor } from '@/server/db/connection'
import {
  flashcardsTable,
  knownPhrasesTable,
  phrasesToSegmentsTable,
  readerTextWordsTable,
  skippedPhrasesTable,
  wordListWordsTable,
} from '@/server/db/schema'
import { and, eq, inArray, notInArray } from 'drizzle-orm'

interface Entry {
  id: number
  charText: string
  pinyinText: string
}

/** Everything that can have an entry only once, with who or what has it. */
const OWNED = [
  { table: flashcardsTable, owner: flashcardsTable.userId },
  { table: knownPhrasesTable, owner: knownPhrasesTable.userId },
  { table: skippedPhrasesTable, owner: skippedPhrasesTable.userId },
  { table: readerTextWordsTable, owner: readerTextWordsTable.textId },
]
/** Everything whose rows would disappear together with an entry. */
const USES = [
  ...OWNED.map(({ table }) => ({ table, column: table.phraseId })),
  { table: phrasesToSegmentsTable, column: phrasesToSegmentsTable.segmentId },
]
const listWords = wordListWordsTable

/** Lists name a word, sometimes without saying which reading is meant. */
const isListed = ({ charText, pinyinText }: Entry) =>
  and(
    eq(listWords.charText, charText),
    inArray(listWords.pinyinText, [pinyinText, '']),
  )

/** Whether anything needs the entry, such as a card, a list or a longer phrase. */
export const isUsed = (executor: DbExecutor, entry: Entry): boolean =>
  USES.some(({ table, column }) =>
    executor
      .select({ id: column })
      .from(table)
      .where(eq(column, entry.id))
      .get(),
  ) ||
  !!executor
    .select({ id: listWords.id })
    .from(listWords)
    .where(isListed(entry))
    .get()

/**
 * Makes cards, marks and texts mean another entry, of some users or of everyone. Who has
 * both entries keeps both. Returns whether anything changed.
 */
export function moveUses(
  executor: DbExecutor,
  from: Entry,
  to: Entry,
  userIds?: string[],
): boolean {
  let moved = 0
  for (const { table, owner } of OWNED) {
    if (userIds && table === readerTextWordsTable) continue
    const havingBoth = executor
      .select({ owner })
      .from(table)
      .where(eq(table.phraseId, to.id))
    moved += executor
      .update(table)
      .set({ phraseId: to.id })
      .where(
        and(
          eq(table.phraseId, from.id),
          notInArray(owner, havingBoth),
          userIds && inArray(owner, userIds),
        ),
      )
      .returning({ owner })
      .all().length
  }
  if (!userIds)
    moved += executor
      .update(phrasesToSegmentsTable)
      .set({ segmentId: to.id })
      .where(eq(phrasesToSegmentsTable.segmentId, from.id))
      .returning({ id: phrasesToSegmentsTable.segmentId })
      .all().length
  return moved > 0
}

/** Gives a word another reading in some lists or in all of them. Returns how many had it. */
export function changeReadingInLists(
  executor: DbExecutor,
  { charText, pinyinText }: Omit<Entry, 'id'>,
  next: string,
  listIds?: number[],
): number {
  const isWord = (pinyin: string) =>
    and(eq(listWords.charText, charText), eq(listWords.pinyinText, pinyin))
  const rows = executor
    .select({ id: listWords.id, listId: listWords.listId })
    .from(listWords)
    .where(
      and(isWord(pinyinText), listIds && inArray(listWords.listId, listIds)),
    )
    .all()
  for (const { id, listId } of rows) {
    const isRow = eq(listWords.id, id)
    const present = executor
      .select({ id: listWords.id })
      .from(listWords)
      .where(and(isWord(next), eq(listWords.listId, listId)))
      .get()
    if (present) executor.delete(listWords).where(isRow).run()
    else executor.update(listWords).set({ pinyinText: next }).where(isRow).run()
  }
  return rows.length
}
