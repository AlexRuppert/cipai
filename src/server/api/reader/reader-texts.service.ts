import { tokenizeChinese } from '@/lib/dictionary/pinyin'
import { countPrepared } from '@/lib/reader/helped-text'
import { countWords, levelOfText, statusOf } from '@/lib/reader/reading'
import { findTexts, MAX_SAVED_TEXTS } from '@/lib/reader/saved-text'
import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import { fitHelp, mergeHelp, type TextHelp } from '@/lib/reader/text-help'
import type { BackupText } from '@/lib/transfer/backup'
import db from '@/server/db/connection'
import {
  flashcardsTable,
  knownPhrasesTable,
  readerTextExplanationsTable,
  readerTextsTable,
  readerTextWordsTable,
} from '@/server/db/schema'
import { listed } from '@/server/db/listed'
import {
  and,
  count,
  desc,
  eq,
  getColumns,
  inArray,
  isNull,
  sql,
  type SQL,
} from 'drizzle-orm'
import { omit } from 'radashi'
import { mapProp } from '../collection'
import type { ReaderDto } from './reader.schema'
import { ReaderService } from './reader.service'

const isOwn = (id: number, userId: string) =>
  and(eq(readerTextsTable.id, id), eq(readerTextsTable.userId, userId))

/** Enough of the content for the heading and excerpt of a text in the list. */
const START_LENGTH = 400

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

const newestFirst = [
  desc(readerTextsTable.updatedAt),
  desc(readerTextsTable.id),
]

/** The texts that a user keeps to read, and the text of the day. */
export abstract class ReaderTextsService {
  /** All that the user stored, the last added or changed first. For the backup. */
  static contents(userId: string): BackupText[] {
    const explanations = Map.groupBy(
      db
        .select(getColumns(readerTextExplanationsTable))
        .from(readerTextExplanationsTable)
        .innerJoin(
          readerTextsTable,
          eq(readerTextExplanationsTable.textId, readerTextsTable.id),
        )
        .where(eq(readerTextsTable.userId, userId))
        .all(),
      ({ textId }) => textId,
    )
    return db
      .select({
        id: readerTextsTable.id,
        title: readerTextsTable.title,
        content: readerTextsTable.content,
        origin: readerTextsTable.origin,
        isDaily: readerTextsTable.isDaily,
        help: readerTextsTable.help,
        finishedAt: readerTextsTable.finishedAt,
        createdAt: readerTextsTable.createdAt,
        updatedAt: readerTextsTable.updatedAt,
      })
      .from(readerTextsTable)
      .where(eq(readerTextsTable.userId, userId))
      .orderBy(...newestFirst)
      .all()
      .map(({ id, ...text }) => ({
        ...text,
        explanations: (explanations.get(id) ?? []).map((row) =>
          omit(row, ['textId']),
        ),
      }))
  }

  /**
   * The texts with how hard they are and how much of them the user knows now. Without the
   * contents, as 500 of them would be too much to send.
   */
  static async all(userId: string): Promise<ReaderDto.SavedText[]> {
    ReaderTextsService.analyzeOld(userId)
    const amounts = await ReaderTextsService.measure(userId)
    const texts = db
      .select({
        id: readerTextsTable.id,
        title: readerTextsTable.title,
        content: sql<string>`substr(${readerTextsTable.content}, 1, ${START_LENGTH})`,
        level: readerTextsTable.level,
        origin: readerTextsTable.origin,
        isDaily: readerTextsTable.isDaily,
        finishedAt: readerTextsTable.finishedAt,
        createdAt: readerTextsTable.createdAt,
        updatedAt: readerTextsTable.updatedAt,
      })
      .from(readerTextsTable)
      .where(eq(readerTextsTable.userId, userId))
      .orderBy(...newestFirst)
      .all()
    return findTexts(texts, '').map((text): ReaderDto.SavedText => ({
      ...omit(text, ['content', 'finishedAt']),
      isFinished: text.finishedAt !== null,
      amounts: amounts.get(text.id) ?? { known: 0, learning: 0, new: 0 },
    }))
  }

  /** The texts that have this, each with the place where it is. */
  static search(query: string, userId: string): ReaderDto.FoundText[] {
    ReaderTextsService.analyzeOld(userId)
    const texts = db
      .select({
        id: readerTextsTable.id,
        title: readerTextsTable.title,
        content: readerTextsTable.content,
        pinyin: readerTextsTable.pinyin,
      })
      .from(readerTextsTable)
      .where(eq(readerTextsTable.userId, userId))
      .all()
      .map((text) => ({ ...text, pinyin: text.pinyin ?? '' }))
    return findTexts(texts, query).map(({ id, heading, excerpt }) => ({
      id,
      heading,
      excerpt,
    }))
  }

  /** What is needed to read it. */
  static get(id: number, userId: string): ReaderDto.FullText | undefined {
    const text = db
      .select({
        title: readerTextsTable.title,
        content: readerTextsTable.content,
        origin: readerTextsTable.origin,
        finishedAt: readerTextsTable.finishedAt,
      })
      .from(readerTextsTable)
      .where(isOwn(id, userId))
      .get()
    if (!text) return undefined
    const { finishedAt, ...rest } = text
    return { ...rest, isFinished: finishedAt !== null }
  }

  /** What AI said about it. Undefined if there is no such text. */
  static help(id: number, userId: string): ReaderDto.Help | undefined {
    const text = db
      .select({ help: readerTextsTable.help })
      .from(readerTextsTable)
      .where(isOwn(id, userId))
      .get()
    if (!text) return undefined
    const explanations = db
      .select({
        sentence: readerTextExplanationsTable.sentence,
        explanation: readerTextExplanationsTable.explanation,
      })
      .from(readerTextExplanationsTable)
      .where(eq(readerTextExplanationsTable.textId, id))
      .all()
    return { ...text, explanations }
  }

  /** The texts with sentences that AI has not explained, and how many. Each needs its whole content. */
  static unprepared(userId: string) {
    const explained = Map.groupBy(
      db
        .select({
          textId: readerTextExplanationsTable.textId,
          sentence: readerTextExplanationsTable.sentence,
        })
        .from(readerTextExplanationsTable)
        .innerJoin(
          readerTextsTable,
          eq(readerTextExplanationsTable.textId, readerTextsTable.id),
        )
        .where(eq(readerTextsTable.userId, userId))
        .all(),
      ({ textId }) => textId,
    )
    return db
      .select({ id: readerTextsTable.id, content: readerTextsTable.content })
      .from(readerTextsTable)
      .where(eq(readerTextsTable.userId, userId))
      .all()
      .map(({ id, content }) => ({
        id,
        ...countPrepared(
          content,
          new Set(mapProp(explained.get(id) ?? [], 'sentence')),
        ),
      }))
      .filter(({ missing }) => missing > 0)
  }

  /** Adds to what AI said before. False if there is no such text. */
  static addHelp(id: number, input: ReaderDto.HelpInput, userId: string) {
    return db.transaction((tx) => {
      const text = tx
        .select({
          content: readerTextsTable.content,
          help: readerTextsTable.help,
        })
        .from(readerTextsTable)
        .where(isOwn(id, userId))
        .get()
      if (!text) return false
      ReaderTextsService.saveHelp(id, text, input)
      return true
    })
  }

  /** Newer help replaces that for the same words and sentences. Call it in a transaction. */
  private static saveHelp(
    id: number,
    { content, help: before }: { content: string; help: TextHelp | null },
    { help, explanations }: ReaderDto.HelpInput,
  ) {
    if (help)
      db.update(readerTextsTable)
        // the text may have changed while AI was answering
        .set({ help: fitHelp(mergeHelp(before, help), content) })
        .where(eq(readerTextsTable.id, id))
        .run()
    for (const { sentence, explanation } of explanations)
      if (content.includes(sentence))
        ReaderTextsService.replaceExplanation(id, sentence, explanation)
  }

  private static replaceExplanation(
    textId: number,
    sentence: string,
    explanation: SentenceExplanation,
  ) {
    db.insert(readerTextExplanationsTable)
      .values({ textId, sentence, explanation })
      .onConflictDoUpdate({
        target: [
          readerTextExplanationsTable.textId,
          readerTextExplanationsTable.sentence,
        ],
        set: { explanation },
      })
      .run()
  }

  /** Replaces what was there; null deletes it. */
  static saveExplanation(
    id: number,
    { sentence, explanation }: ReaderDto.ExplanationInput,
    userId: string,
  ): 'saved' | 'missing' | 'changed' {
    return db.transaction((tx) => {
      const text = ReaderTextsService.get(id, userId)
      if (!text) return 'missing'
      if (!explanation) {
        tx.delete(readerTextExplanationsTable)
          .where(
            and(
              eq(readerTextExplanationsTable.textId, id),
              eq(readerTextExplanationsTable.sentence, sentence),
            ),
          )
          .run()
        return 'saved'
      }
      if (!text.content.includes(sentence)) return 'changed'
      ReaderTextsService.replaceExplanation(id, sentence, explanation)
      return 'saved'
    })
  }

  /** The text of the day does not count, because it is only there until the next one. */
  static hasRoom(userId: string): boolean {
    const kept = db
      .select({ count: count() })
      .from(readerTextsTable)
      .where(
        and(
          eq(readerTextsTable.userId, userId),
          eq(readerTextsTable.isDaily, false),
        ),
      )
      .get()
    return (kept?.count ?? 0) < MAX_SAVED_TEXTS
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
    {
      content,
      title,
      origin = 'user',
      isDaily = false,
      help,
      explanations = [],
    }: ReaderDto.NewText,
    userId: string,
  ): { id: number } | undefined {
    return db.transaction((tx) => {
      const same = tx
        .select({
          id: readerTextsTable.id,
          isDaily: readerTextsTable.isDaily,
          help: readerTextsTable.help,
        })
        .from(readerTextsTable)
        .where(
          and(
            eq(readerTextsTable.userId, userId),
            eq(readerTextsTable.content, content),
          ),
        )
        .get()
      if (same) {
        // the user saves it, so it must not disappear tomorrow
        if (same.isDaily && !isDaily) {
          const kept = ReaderTextsService.keep(same.id, userId)
          if (kept === 'full') return undefined
        }
        if (title?.trim())
          tx.update(readerTextsTable)
            .set({ title: title.trim() })
            .where(eq(readerTextsTable.id, same.id))
            .run()
        ReaderTextsService.saveHelp(
          same.id,
          { content, help: same.help },
          { help, explanations },
        )
        return { id: same.id }
      }
      if (isDaily)
        tx.delete(readerTextsTable)
          .where(
            and(
              eq(readerTextsTable.userId, userId),
              eq(readerTextsTable.isDaily, true),
            ),
          )
          .run()
      else if (!ReaderTextsService.hasRoom(userId)) return undefined
      const { columns, counts } = analyze(ReaderService.split(content))
      const now = new Date()
      const { id } = tx
        .insert(readerTextsTable)
        .values({
          userId,
          content,
          title: title?.trim() || null,
          origin,
          isDaily,
          ...columns,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: readerTextsTable.id })
        .get()
      ReaderTextsService.saveWords(id, counts)
      ReaderTextsService.saveHelp(
        id,
        { content, help: null },
        { help, explanations },
      )
      return { id }
    })
  }

  /**
   * Adds a text of a backup with its dates. One with the same content stays as it is and only
   * gets the help that it lacks; the text of the day is not replaced.
   */
  static restore(
    { explanations, ...text }: BackupText,
    userId: string,
  ): 'added' | 'present' | 'full' {
    return db.transaction((tx) => {
      const find = (condition: SQL) =>
        tx
          .select({ id: readerTextsTable.id, help: readerTextsTable.help })
          .from(readerTextsTable)
          .where(and(eq(readerTextsTable.userId, userId), condition))
          .get()
      const same = find(eq(readerTextsTable.content, text.content))
      let id = same?.id
      if (id === undefined) {
        if (text.isDaily && find(eq(readerTextsTable.isDaily, true)))
          return 'present'
        if (!text.isDaily && !ReaderTextsService.hasRoom(userId)) return 'full'
        const { columns, counts } = analyze(ReaderService.split(text.content))
        id = tx
          .insert(readerTextsTable)
          .values({ userId, ...text, ...columns })
          .returning({ id: readerTextsTable.id })
          .get().id
        ReaderTextsService.saveWords(id, counts)
      }
      if (same && !same.help && text.help)
        tx.update(readerTextsTable)
          .set({ help: text.help })
          .where(eq(readerTextsTable.id, same.id))
          .run()
      for (const { sentence, explanation } of explanations) {
        if (!text.content.includes(sentence)) continue
        tx.insert(readerTextExplanationsTable)
          .values({ textId: id, sentence, explanation })
          .onConflictDoNothing()
          .run()
      }
      return same ? 'present' : 'added'
    })
  }

  /** Without a title, it stays; an empty one is removed. False if there is no such text. */
  static update(
    id: number,
    { content, title }: ReaderDto.Content,
    userId: string,
  ): boolean {
    return db.transaction((tx) => {
      const before = tx
        .select({ help: readerTextsTable.help })
        .from(readerTextsTable)
        .where(isOwn(id, userId))
        .get()
      if (!before) return false
      const { columns, counts } = analyze(ReaderService.split(content))
      tx.update(readerTextsTable)
        .set({
          content,
          ...(title !== undefined && { title: title.trim() || null }),
          ...columns,
          help: before.help && fitHelp(before.help, content),
          updatedAt: new Date(),
        })
        .where(isOwn(id, userId))
        .run()
      // of sentences that are no longer there
      tx.delete(readerTextExplanationsTable)
        .where(
          and(
            eq(readerTextExplanationsTable.textId, id),
            sql`instr(${content}, ${readerTextExplanationsTable.sentence}) = 0`,
          ),
        )
        .run()
      ReaderTextsService.saveWords(id, counts)
      return true
    })
  }

  /** Makes the text of the day one that stays. */
  static keep(id: number, userId: string): 'kept' | 'full' | 'missing' {
    return db.transaction((tx) => {
      const text = tx
        .select({ isDaily: readerTextsTable.isDaily })
        .from(readerTextsTable)
        .where(isOwn(id, userId))
        .get()
      if (!text) return 'missing'
      if (!text.isDaily) return 'kept'
      if (!ReaderTextsService.hasRoom(userId)) return 'full'
      tx.update(readerTextsTable)
        .set({ isDaily: false })
        .where(isOwn(id, userId))
        .run()
      return 'kept'
    })
  }

  /** False if there is no such text. */
  static setFinished(id: number, isFinished: boolean, userId: string): boolean {
    const changed = db
      .update(readerTextsTable)
      .set({ finishedAt: isFinished ? new Date() : null })
      .where(isOwn(id, userId))
      .returning({ id: readerTextsTable.id })
      .all()
    return changed.length > 0
  }

  /** Returns how many there were. */
  static delete(ids: number[], userId: string): number {
    return db
      .delete(readerTextsTable)
      .where(
        and(
          inArray(readerTextsTable.id, listed(ids)),
          eq(readerTextsTable.userId, userId),
        ),
      )
      .returning({ id: readerTextsTable.id })
      .all().length
  }
}
