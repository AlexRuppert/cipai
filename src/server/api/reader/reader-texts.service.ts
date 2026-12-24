import { tokenizeChinese } from '@/lib/dictionary/pinyin'
import { countWords, levelOfText, statusOf } from '@/lib/reader/reading'
import { MAX_SAVED_TEXTS } from '@/lib/reader/saved-text'
import db from '@/server/db/connection'
import {
  flashcardsTable,
  knownPhrasesTable,
  readerTextsTable,
  readerTextWordsTable,
} from '@/server/db/schema'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { mapProp } from '../collection'
import type { ReaderDto } from './reader.schema'
import { ReaderService } from './reader.service'

const isOwn = (id: number, userId: string) =>
  and(eq(readerTextsTable.id, id), eq(readerTextsTable.userId, userId))

/** What only depends on the text and the dictionary, so it is stored with the text. */
function analyze({ tokens, words }: ReturnType<typeof ReaderService.split>) {
  const pinyin = tokens
    .flatMap(({ text, pinyinText }, index) =>
      tokenizeChinese(text, words[index]?.pinyinText ?? pinyinText ?? ''),
    )
    .map((token) => token.pinyin?.toLowerCase() ?? '')
    .join(' ')
  return {
    columns: { pinyin, level: levelOfText(words) },
    counts: countWords(words).map(({ word, count }) => ({
      phraseId: word.id,
      count,
    })),
  }
}

/** The texts that a user keeps to read. */
export abstract class ReaderTextsService {
  /** The last added or changed first. */
  static contents(userId: string) {
    return db
      .select({
        id: readerTextsTable.id,
        title: readerTextsTable.title,
        content: readerTextsTable.content,
        createdAt: readerTextsTable.createdAt,
        updatedAt: readerTextsTable.updatedAt,
      })
      .from(readerTextsTable)
      .where(eq(readerTextsTable.userId, userId))
      .orderBy(desc(readerTextsTable.updatedAt), desc(readerTextsTable.id))
      .all()
  }

  /** The texts with how hard they are and how much of them the user knows now. */
  static async all(userId: string): Promise<ReaderDto.SavedText[]> {
    ReaderTextsService.analyzeOld(userId)
    const analyses = new Map(
      db
        .select({
          id: readerTextsTable.id,
          pinyin: readerTextsTable.pinyin,
          level: readerTextsTable.level,
        })
        .from(readerTextsTable)
        .where(eq(readerTextsTable.userId, userId))
        .all()
        .map((analysis) => [analysis.id, analysis]),
    )
    const amounts = await ReaderTextsService.measure(userId)
    return ReaderTextsService.contents(userId).map((text) => ({
      ...text,
      pinyin: analyses.get(text.id)?.pinyin ?? '',
      level: analyses.get(text.id)?.level ?? null,
      amounts: amounts.get(text.id) ?? { known: 0, learning: 0, new: 0 },
    }))
  }

  /** How many running words of each text have each status. */
  private static async measure(userId: string) {
    const inOwnTexts = and(
      eq(readerTextWordsTable.textId, readerTextsTable.id),
      eq(readerTextsTable.userId, userId),
    )
    const inLibrary = db
      .selectDistinct({ id: readerTextWordsTable.phraseId })
      .from(readerTextWordsTable)
      .innerJoin(readerTextsTable, inOwnTexts)
      .innerJoin(
        flashcardsTable,
        and(
          eq(flashcardsTable.phraseId, readerTextWordsTable.phraseId),
          eq(flashcardsTable.userId, userId),
        ),
      )
      .all()
    const levels = await ReaderService.levels(mapProp(inLibrary, 'id'), userId)
    const known = new Set(
      mapProp(
        db
          .select({ id: knownPhrasesTable.phraseId })
          .from(knownPhrasesTable)
          .where(eq(knownPhrasesTable.userId, userId))
          .all(),
        'id',
      ),
    )
    const amounts = new Map<number, ReaderDto.SavedText['amounts']>()
    const rows = db
      .select({
        textId: readerTextWordsTable.textId,
        phraseId: readerTextWordsTable.phraseId,
        count: readerTextWordsTable.count,
      })
      .from(readerTextWordsTable)
      .innerJoin(readerTextsTable, inOwnTexts)
      .all()
    for (const { textId, phraseId, count } of rows) {
      const status = statusOf({
        level: levels.get(phraseId) ?? null,
        isKnown: known.has(phraseId),
      })
      const sums = amounts.get(textId) ?? { known: 0, learning: 0, new: 0 }
      sums[status] += count
      amounts.set(textId, sums)
    }
    return amounts
  }

  /** For texts that were saved before their words were stored. */
  private static analyzeOld(userId: string) {
    const old = db
      .select({ id: readerTextsTable.id, content: readerTextsTable.content })
      .from(readerTextsTable)
      .where(
        and(
          eq(readerTextsTable.userId, userId),
          isNull(readerTextsTable.pinyin),
        ),
      )
      .all()
    for (const { id, content } of old)
      ReaderTextsService.saveAnalysis(id, analyze(ReaderService.split(content)))
  }

  private static saveAnalysis(
    id: number,
    { columns, counts }: ReturnType<typeof analyze>,
  ) {
    db.transaction((tx) => {
      tx.update(readerTextsTable)
        .set(columns)
        .where(eq(readerTextsTable.id, id))
        .run()
      ReaderTextsService.saveWords(id, counts)
    })
  }

  /** Call it when a text is opened: the dictionary may have new words since it was saved. */
  static refresh(
    content: string,
    split: ReturnType<typeof ReaderService.split>,
    userId: string,
  ) {
    const saved = db
      .select({
        id: readerTextsTable.id,
        pinyin: readerTextsTable.pinyin,
        level: readerTextsTable.level,
      })
      .from(readerTextsTable)
      .where(
        and(
          eq(readerTextsTable.userId, userId),
          eq(readerTextsTable.content, content),
        ),
      )
      .get()
    if (!saved) return
    const analysis = analyze(split)
    const { columns, counts } = analysis
    const stored = new Map(
      db
        .select({
          phraseId: readerTextWordsTable.phraseId,
          count: readerTextWordsTable.count,
        })
        .from(readerTextWordsTable)
        .where(eq(readerTextWordsTable.textId, saved.id))
        .all()
        .map(({ phraseId, count }) => [phraseId, count]),
    )
    const isSame =
      saved.pinyin === columns.pinyin &&
      saved.level === columns.level &&
      stored.size === counts.length &&
      counts.every(({ phraseId, count }) => stored.get(phraseId) === count)
    if (!isSame) ReaderTextsService.saveAnalysis(saved.id, analysis)
  }

  /** Call it in a transaction. */
  private static saveWords(
    textId: number,
    counts: { phraseId: number; count: number }[],
  ) {
    db.delete(readerTextWordsTable)
      .where(eq(readerTextWordsTable.textId, textId))
      .run()
    if (!counts.length) return
    db.insert(readerTextWordsTable)
      .values(counts.map((entry) => ({ textId, ...entry })))
      .run()
  }

  /**
   * Returns the id. The same text again is not a second one, but can get a title. Undefined
   * if there is no room.
   */
  static create(
    { content, title }: ReaderDto.Content,
    userId: string,
  ): { id: number } | undefined {
    return db.transaction((tx) => {
      const texts = ReaderTextsService.contents(userId)
      const same = texts.find((text) => text.content === content)
      if (same) {
        if (title?.trim())
          tx.update(readerTextsTable)
            .set({ title: title.trim() })
            .where(eq(readerTextsTable.id, same.id))
            .run()
        return { id: same.id }
      }
      if (texts.length >= MAX_SAVED_TEXTS) return undefined
      const { columns, counts } = analyze(ReaderService.split(content))
      const now = new Date()
      const { id } = tx
        .insert(readerTextsTable)
        .values({
          userId,
          content,
          title: title?.trim() || null,
          ...columns,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: readerTextsTable.id })
        .get()
      ReaderTextsService.saveWords(id, counts)
      return { id }
    })
  }

  /** Without a title, it stays; an empty one is removed. False if there is no such text. */
  static update(
    id: number,
    { content, title }: ReaderDto.Content,
    userId: string,
  ): boolean {
    return db.transaction((tx) => {
      const isFound = tx
        .select({ id: readerTextsTable.id })
        .from(readerTextsTable)
        .where(isOwn(id, userId))
        .get()
      if (!isFound) return false
      const { columns, counts } = analyze(ReaderService.split(content))
      tx.update(readerTextsTable)
        .set({
          content,
          ...(title !== undefined && { title: title.trim() || null }),
          ...columns,
          updatedAt: new Date(),
        })
        .where(isOwn(id, userId))
        .run()
      ReaderTextsService.saveWords(id, counts)
      return true
    })
  }

  static delete(id: number, userId: string): boolean {
    const removed = db
      .delete(readerTextsTable)
      .where(isOwn(id, userId))
      .returning({ id: readerTextsTable.id })
      .all()
    return removed.length > 0
  }
}
