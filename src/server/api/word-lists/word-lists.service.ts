import { normalizePinyin } from '@/lib/dictionary/pinyin'
import type { BackupList } from '@/lib/transfer/backup'
import {
  arrangeLists,
  createWordIndex,
  isSameWord,
  MAX_LIST_WORDS,
  MAX_LISTS,
  type ListWord,
} from '@/lib/word-lists/word-lists'
import db, { type DbExecutor } from '@/server/db/connection'
import { listed } from '@/server/db/listed'
import {
  flashcardsTable,
  phrasesTable,
  wordListsTable,
  wordListWordsTable,
} from '@/server/db/schema'
import {
  aliasedTable,
  and,
  asc,
  count,
  eq,
  getColumns,
  inArray,
  isNull,
  max,
} from 'drizzle-orm'
import { cluster } from 'radashi'
import type { WordListDto } from './word-lists.schema'

type Result = 'taken' | 'full' | 'not-found' | 'too-deep'

const lists = wordListsTable
const listWords = wordListWordsTable

/** A user's lists of words. They say nothing about what is learned. */
export abstract class WordListsService {
  static all(userId: string): WordListDto.Output.List[] {
    const rows = db.select().from(lists).where(eq(lists.userId, userId)).all()
    if (!rows.length) return []
    const all = WordListsService.words(eq(lists.userId, userId))
    const find = createWordIndex(all)
    const found = new Set<number>()
    for (const card of WordListsService.library(userId))
      for (const { id } of find(card)) found.add(id)
    const words = Map.groupBy(all, ({ listId }) => listId)
    return rows.map((row) => {
      const { userId: _, ...list } = row
      const own = words.get(list.id) ?? []
      return {
        ...list,
        words: own.length,
        inLibrary: own.filter(({ id }) => found.has(id)).length,
      }
    })
  }

  /** Everything, by name, for a backup. */
  static contents(userId: string): BackupList[] {
    const rows = arrangeLists(
      db.select().from(lists).where(eq(lists.userId, userId)).all(),
    )
    const words = Map.groupBy(
      WordListsService.words(eq(lists.userId, userId)),
      ({ listId }) => listId,
    )
    const describe = ({ id, name }: { id: number; name: string }) => ({
      name,
      words: (words.get(id) ?? []).map(({ charText, pinyinText }) => ({
        charText,
        pinyinText,
      })),
    })
    return rows
      .filter(({ parentId }) => parentId === null)
      .map((list) => ({
        ...describe(list),
        sections: rows
          .filter(({ parentId }) => parentId === list.id)
          .map(describe),
      }))
  }

  private static library(userId: string): ListWord[] {
    return db
      .select({
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
      })
      .from(flashcardsTable)
      .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
      .where(eq(flashcardsTable.userId, userId))
      .all()
  }

  /** In the order of each list. */
  private static words(where: ReturnType<typeof and>) {
    return db
      .select(getColumns(listWords))
      .from(listWords)
      .innerJoin(lists, eq(listWords.listId, lists.id))
      .where(where)
      .orderBy(asc(listWords.position), asc(listWords.id))
      .all()
  }

  /** The words of a list and its sections. */
  static wordsOf(
    id: number,
    userId: string,
  ): WordListDto.Output.Word[] | undefined {
    if (!WordListsService.find(id, userId)) return undefined
    return WordListsService.words(
      and(
        eq(lists.userId, userId),
        inArray(lists.id, [id, ...WordListsService.sectionIds(id)]),
      ),
    ).map((row) => {
      const { position: _, ...word } = row
      return word
    })
  }

  /** Finds the lists of an entry: a section also stands for its list. */
  static createLookup(userId: string): (entry: ListWord) => number[] {
    const rows = db
      .select({
        charText: listWords.charText,
        pinyinText: listWords.pinyinText,
        listId: listWords.listId,
        parentId: lists.parentId,
      })
      .from(listWords)
      .innerJoin(lists, eq(listWords.listId, lists.id))
      .where(eq(lists.userId, userId))
      .all()
    if (!rows.length) return () => []
    const find = createWordIndex(rows)
    return (entry) => [
      ...new Set(
        find(entry).flatMap(({ listId, parentId }) =>
          parentId === null ? [listId] : [listId, parentId],
        ),
      ),
    ]
  }

  /** The lists and sections that some entries are in, as cards show them. */
  static createNamedLookup(
    userId: string,
    entries: ListWord[],
  ): (entry: ListWord) => WordListDto.Output.Named[] {
    const parents = aliasedTable(lists, 'parents')
    const texts = [...new Set(entries.map(({ charText }) => charText))]
    const rows = db
      .select({
        charText: listWords.charText,
        pinyinText: listWords.pinyinText,
        id: lists.id,
        name: lists.name,
        parentId: lists.parentId,
        parentName: parents.name,
      })
      .from(listWords)
      .innerJoin(lists, eq(listWords.listId, lists.id))
      .leftJoin(parents, eq(lists.parentId, parents.id))
      .where(
        and(
          eq(lists.userId, userId),
          inArray(listWords.charText, listed(texts)),
        ),
      )
      .orderBy(asc(lists.id))
      .all()
    const find = createWordIndex(rows)
    return (entry) =>
      find(entry).map(({ id, name, parentId, parentName }) => ({
        id,
        name,
        parentId,
        parentName,
      }))
  }

  /** Where an entry is, with the word of the list that means it. */
  static membershipsOf(
    entry: ListWord,
    userId: string,
  ): WordListDto.Output.Membership[] {
    return WordListsService.words(
      and(eq(lists.userId, userId), eq(listWords.charText, entry.charText)),
    )
      .filter((word) => isSameWord(word, entry))
      .map(({ id, listId }) => ({ listId, wordId: id }))
  }

  static create(
    { name, parentId = null, words = [] }: WordListDto.Input.Post,
    userId: string,
  ): number | Result {
    return db.transaction((tx) => {
      const parent =
        parentId === null
          ? undefined
          : WordListsService.find(parentId, userId, tx)
      if (parentId !== null && !parent) return 'not-found'
      if (parent && parent.parentId !== null) return 'too-deep'
      if (WordListsService.findByName(name, parentId, userId, tx))
        return 'taken'
      if (parent && words.some(({ section }) => section)) return 'too-deep'
      const sections = new Set(words.flatMap(({ section }) => section ?? []))
      if (!WordListsService.hasRoom(userId, 1 + sections.size, tx))
        return 'full'
      if (!WordListsService.hasRoomForWords(userId, words.length, tx))
        return 'full'
      const id = WordListsService.insert(name, parentId, userId, tx)
      WordListsService.insertWords(id, words, userId, tx)
      return id
    })
  }

  static update(
    id: number,
    { name, parentId }: WordListDto.Input.Put,
    userId: string,
  ): 'saved' | Result {
    return db.transaction((tx) => {
      const list = WordListsService.find(id, userId, tx)
      if (!list) return 'not-found'
      const next = {
        name: name?.trim() ?? list.name,
        parentId: parentId === undefined ? list.parentId : parentId,
      }
      const isMoved = next.parentId !== list.parentId
      if (isMoved && next.parentId !== null) {
        const parent = WordListsService.find(next.parentId, userId, tx)
        if (!parent) return 'not-found'
        if (
          parent.id === id ||
          parent.parentId !== null ||
          WordListsService.sectionIds(id, tx).length
        )
          return 'too-deep'
      }
      const same = WordListsService.findByName(
        next.name,
        next.parentId,
        userId,
        tx,
      )
      if (same && same.id !== id) return 'taken'
      tx.update(lists)
        .set({
          ...next,
          ...(isMoved && {
            position: WordListsService.nextPosition(next.parentId, userId, tx),
          }),
        })
        .where(eq(lists.id, id))
        .run()
      return 'saved'
    })
  }

  static delete(id: number, userId: string): boolean {
    const deleted = db
      .delete(lists)
      .where(and(eq(lists.id, id), eq(lists.userId, userId)))
      .returning({ id: lists.id })
      .all()
    return deleted.length > 0
  }

  /** Words that are there already are skipped. */
  static addWords(
    id: number,
    words: WordListDto.Input.Word[],
    userId: string,
  ): 'saved' | Result {
    return db.transaction((tx) => {
      const list = WordListsService.find(id, userId, tx)
      if (!list) return 'not-found'
      const sections = new Set(words.flatMap(({ section }) => section ?? []))
      if (sections.size && list.parentId !== null) return 'too-deep'
      const created = [...sections].filter(
        (name) => !WordListsService.findByName(name, id, userId, tx),
      )
      if (
        created.length &&
        !WordListsService.hasRoom(userId, created.length, tx)
      )
        return 'full'
      if (!WordListsService.hasRoomForWords(userId, words.length, tx))
        return 'full'
      WordListsService.insertWords(id, words, userId, tx)
      return 'saved'
    })
  }

  /**
   * Adds entries to exactly this list or section, or removes them. Returns the ids of the
   * entries for which something changed.
   */
  static setEntries(
    id: number,
    entries: (ListWord & { id: number })[],
    isOn: boolean,
    userId: string,
  ): number[] | Result {
    return db.transaction((tx) => {
      if (!WordListsService.find(id, userId, tx)) return 'not-found'
      const find = createWordIndex(
        tx.select().from(listWords).where(eq(listWords.listId, id)).all(),
      )
      const changed = entries.filter((entry) => !!find(entry).length !== isOn)
      if (isOn) {
        if (!WordListsService.hasRoomForWords(userId, changed.length, tx))
          return 'full'
        WordListsService.insertInto(id, changed, tx)
      } else {
        const rows = changed.flatMap((entry) => find(entry))
        tx.delete(listWords)
          .where(inArray(listWords.id, listed(rows.map((row) => row.id))))
          .run()
      }
      return changed.map((entry) => entry.id)
    })
  }

  /** Moves words of a list or its sections to the end of another list or section. */
  static moveWords(
    id: number,
    { wordIds, to }: WordListDto.Input.Move,
    userId: string,
  ): 'saved' | Result {
    return db.transaction((tx) => {
      if (
        !WordListsService.find(id, userId, tx) ||
        !WordListsService.find(to, userId, tx)
      )
        return 'not-found'
      const chosen = new Set(wordIds)
      const from = [id, ...WordListsService.sectionIds(id, tx)]
      const moved = from
        .filter((listId) => listId !== to)
        .flatMap((listId) =>
          tx
            .select()
            .from(listWords)
            .where(eq(listWords.listId, listId))
            .orderBy(asc(listWords.position), asc(listWords.id))
            .all(),
        )
        .filter((word) => chosen.has(word.id))
      tx.delete(listWords)
        .where(inArray(listWords.id, listed(moved.map((word) => word.id))))
        .run()
      WordListsService.insertInto(to, moved, tx)
      return 'saved'
    })
  }

  static removeWords(id: number, wordIds: number[], userId: string): boolean {
    if (!WordListsService.find(id, userId)) return false
    db.delete(listWords)
      .where(
        and(
          inArray(listWords.id, listed(wordIds)),
          inArray(listWords.listId, [id, ...WordListsService.sectionIds(id)]),
        ),
      )
      .run()
    return true
  }

  static setReading(
    id: number,
    { wordId, charText, pinyinText }: WordListDto.Input.Reading,
    userId: string,
  ): boolean {
    return db.transaction((tx) => {
      if (!WordListsService.find(id, userId, tx)) return false
      const ids = [id, ...WordListsService.sectionIds(id, tx)]
      const isWord = eq(listWords.id, wordId)
      const word = tx
        .select()
        .from(listWords)
        .where(and(isWord, inArray(listWords.listId, ids)))
        .get()
      if (!word) return false
      const next = { charText, pinyinText: normalizePinyin(pinyinText) }
      const same = tx
        .select({ id: listWords.id })
        .from(listWords)
        .where(
          and(
            eq(listWords.listId, word.listId),
            eq(listWords.charText, next.charText),
            eq(listWords.pinyinText, next.pinyinText),
          ),
        )
        .get()
      // the list had this reading already
      if (same && same.id !== wordId) tx.delete(listWords).where(isWord).run()
      else tx.update(listWords).set(next).where(isWord).run()
      return true
    })
  }

  /**
   * Adds a list of a backup to the one with the same name, or creates it. Returns whether
   * there was room for all words. Call it inside a transaction.
   */
  static restore(
    {
      name,
      sections,
      words,
    }: { name: string; sections: string[]; words: WordListDto.Input.Word[] },
    userId: string,
    tx: DbExecutor,
  ): { isNew: boolean; isFull: boolean } {
    const present = WordListsService.findByName(name, null, userId, tx)
    if (!present && !WordListsService.hasRoom(userId, 1, tx))
      return { isNew: false, isFull: true }
    const id = present?.id ?? WordListsService.insert(name, null, userId, tx)
    let isFull = false
    for (const section of sections) {
      if (WordListsService.findByName(section, id, userId, tx)) continue
      if (WordListsService.hasRoom(userId, 1, tx))
        WordListsService.insert(section, id, userId, tx)
      else isFull = true
    }
    // each section on its own, so that a part is loaded if there is no room for all
    for (const [section, some] of Map.groupBy(words, (word) => word.section)) {
      const listId =
        section === undefined
          ? id
          : WordListsService.findByName(section, id, userId, tx)?.id
      if (listId === undefined) continue // there was no room for the section
      const present = WordListsService.presentWords(listId, tx)
      const missing = some.filter(({ charText }) => !present.has(charText))
      if (WordListsService.hasRoomForWords(userId, missing.length, tx))
        WordListsService.insertInto(listId, some, tx)
      else isFull = true
    }
    return { isNew: !present, isFull }
  }

  private static find(id: number, userId: string, tx: DbExecutor = db) {
    return tx
      .select()
      .from(lists)
      .where(and(eq(lists.id, id), eq(lists.userId, userId)))
      .get()
  }

  private static findByName(
    name: string,
    parentId: number | null,
    userId: string,
    tx: DbExecutor,
  ) {
    return tx
      .select({ id: lists.id })
      .from(lists)
      .where(
        and(
          eq(lists.userId, userId),
          eq(lists.name, name.trim()),
          parentId === null
            ? isNull(lists.parentId)
            : eq(lists.parentId, parentId),
        ),
      )
      .get()
  }

  private static sectionIds(id: number, tx: DbExecutor = db): number[] {
    return tx
      .select({ id: lists.id })
      .from(lists)
      .where(eq(lists.parentId, id))
      .all()
      .map((section) => section.id)
  }

  private static nextPosition(
    parentId: number | null,
    userId: string,
    tx: DbExecutor,
  ): number {
    const last = tx
      .select({ position: max(lists.position) })
      .from(lists)
      .where(
        and(
          eq(lists.userId, userId),
          parentId === null
            ? isNull(lists.parentId)
            : eq(lists.parentId, parentId),
        ),
      )
      .get()
    return (last?.position ?? -1) + 1
  }

  private static hasRoom(userId: string, more: number, tx: DbExecutor) {
    const row = tx
      .select({ lists: count() })
      .from(lists)
      .where(eq(lists.userId, userId))
      .get()
    return (row?.lists ?? 0) + more <= MAX_LISTS
  }

  private static hasRoomForWords(userId: string, more: number, tx: DbExecutor) {
    const row = tx
      .select({ words: count() })
      .from(listWords)
      .innerJoin(lists, eq(listWords.listId, lists.id))
      .where(eq(lists.userId, userId))
      .get()
    return (row?.words ?? 0) + more <= MAX_LIST_WORDS
  }

  private static insert(
    name: string,
    parentId: number | null,
    userId: string,
    tx: DbExecutor,
  ): number {
    return tx
      .insert(lists)
      .values({
        name: name.trim(),
        parentId,
        userId,
        position: WordListsService.nextPosition(parentId, userId, tx),
      })
      .returning({ id: lists.id })
      .get().id
  }

  private static presentWords(listId: number, tx: DbExecutor) {
    return Map.groupBy(
      tx.select().from(listWords).where(eq(listWords.listId, listId)).all(),
      ({ charText }) => charText,
    )
  }

  private static insertWords(
    id: number,
    words: WordListDto.Input.Word[],
    userId: string,
    tx: DbExecutor,
  ) {
    for (const [section, some] of Map.groupBy(words, (word) =>
      word.section?.trim(),
    )) {
      const listId =
        section === undefined
          ? id
          : (WordListsService.findByName(section, id, userId, tx)?.id ??
            WordListsService.insert(section, id, userId, tx))
      WordListsService.insertInto(listId, some, tx)
    }
  }

  /** A word whose reading is open and one with a reading are the same, so one of them stays. */
  private static insertInto(
    listId: number,
    words: ListInput[],
    tx: DbExecutor,
  ) {
    const present = WordListsService.presentWords(listId, tx)
    let position = Math.max(
      -1,
      ...[...present.values()].flat().map((word) => word.position),
    )
    const readings = new Map(
      [...present].map(([text, rows]) => [
        text,
        new Set(rows.map(({ pinyinText }) => pinyinText)),
      ]),
    )
    const added: (typeof listWords.$inferInsert)[] = []
    for (const word of words) {
      const charText = word.charText.trim()
      // without pinyin, the normalization makes one up
      const pinyinText = word.pinyinText ? normalizePinyin(word.pinyinText) : ''
      const known = readings.get(charText) ?? new Set()
      if (known.has(pinyinText) || (known.size && !pinyinText)) continue
      if (known.has('')) {
        const open = present.get(charText)?.find((row) => !row.pinyinText)
        if (open)
          tx.update(listWords)
            .set({ pinyinText })
            .where(eq(listWords.id, open.id))
            .run()
        else
          added.find(
            (row) => row.charText === charText && !row.pinyinText,
          )!.pinyinText = pinyinText
        known.delete('')
      } else added.push({ listId, position: ++position, charText, pinyinText })
      readings.set(charText, known.add(pinyinText))
    }
    // a statement can have only so many values
    for (const some of cluster(added, 1000))
      tx.insert(listWords).values(some).run()
  }
}

type ListInput = Pick<WordListDto.Input.Word, 'charText' | 'pinyinText'>
