import { getKey } from '@/lib/dictionary/dictionary'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import { newReadingOf } from '@/lib/dictionary/new-reading'
import type { BackupAnswer, BackupEntry } from '@/lib/transfer/backup'
import type { RetentionLevel } from '@/lib/settings/user-settings'
import db, { type DbExecutor } from '@/server/db/connection'
import { isFromDictionary } from '@/server/db/from-dictionary'
import { listed } from '@/server/db/listed'
import {
  AI_SOURCE,
  flashcardDirectionsTable,
  flashcardReviewLogsTable,
  flashcardsTable,
  flashcardsToTagsTable,
  knownPhrasesTable,
  phrasesTable,
  skippedPhrasesTable,
  tagsTable,
  type Schedule,
} from '@/server/db/schema'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { cluster, omit, unique } from 'radashi'
import { PhraseMaintenance } from '../dictionary/phrases/phraseMaintenance'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import { FsrsService } from '../fsrs/fsrs.service'
import { GrammarSentencesService } from '../grammar/grammar-sentences.service'
import { GrammarService } from '../grammar/grammar.service'
import { ReaderTextsService } from '../reader/reader-texts.service'
import { SettingsService } from '../settings/settings.service'
import { TrainingService } from '../training/training.service'
import { WordListsService } from '../word-lists/word-lists.service'
import {
  readGrammar,
  readGrammarSentence,
  readList,
  readName,
  readSkipped,
  readTag,
  readText,
  readTraining,
  readWord,
  type BackupDto,
  type ReadDirection,
  type ReadWord,
} from './backup.schema'

type Name = Pick<BackupEntry, 'charText' | 'pinyinText'>

const keyOf = (word: Name) => getKey(word.charText, word.pinyinText)

/** What the file says about a direction, calculated where it says nothing usable. */
function progressOf(
  { schedule, history }: ReadDirection,
  retention: RetentionLevel,
): { schedule: Schedule; logs: BackupAnswer[] } {
  const isComplete = history.every((answer) =>
    Object.values(answer).every((value) => value !== undefined),
  )
  if (schedule && isComplete)
    return {
      schedule: omit(schedule, ['model']),
      logs: history as BackupAnswer[],
    }
  const replayed = FsrsService.replay(history, retention)
  return {
    schedule: schedule ? omit(schedule, ['model']) : replayed.schedule,
    logs: replayed.logs.map((log, index) => {
      const saved = history[index]!
      return {
        rating: saved.rating,
        reviewedAt: saved.reviewedAt,
        elapsedDays: saved.elapsedDays ?? log.elapsedDays,
        scheduledDays: saved.scheduledDays ?? log.scheduledDays,
        state: saved.state ?? log.state,
        stateAfter: saved.stateAfter ?? log.stateAfter,
      }
    }),
  }
}

const lastAnswerOf = ({ schedule, history }: ReadDirection) =>
  schedule?.lastReview ?? history.at(-1)?.reviewedAt ?? null

/**
 * Adds a backup to what the user has. Nothing is deleted, and loading the same again
 * changes nothing. The rules are in docs/concepts.md.
 */
export abstract class ImportService {
  static async load(part: BackupDto.Part, userId: string) {
    const now = new Date()
    let damaged = 0
    /** The usable items of a list; the others are counted. */
    const readAll = <T>(
      items: unknown[] | undefined,
      read: (item: unknown, now: Date) => T | undefined,
    ): T[] =>
      (items ?? []).flatMap((item) => {
        const result = read(item, now)
        if (result === undefined) damaged++
        return result ?? []
      })
    const tags = readAll(part.tags, readTag)
    const texts = readAll(part.texts, readText)
    const words = ImportService.withNewReadings(readAll(part.words, readWord))
    const knownWords = ImportService.withNewReadings(
      readAll(part.knownWords, readName),
    )
    const skippedWords = ImportService.withNewReadings(
      readAll(part.skippedWords, readSkipped),
    )
    const lists = readAll(part.lists, readList)
    const grammar = readAll(part.grammar, readGrammar)
    const grammarSentences = readAll(part.grammarSentences, readGrammarSentence)
    const training = readAll(part.training, readTraining)

    await ImportService.addMissingEntries(words)
    // after the words, as a list can have some that only the file has
    for (const list of lists)
      list.words = ImportService.withNewReadings(list.words)
    const keys = unique([...words, ...knownWords, ...skippedWords].map(keyOf))
    const ids = new Map(
      (await PhrasesService.getPhraseIdsFromKeys(keys)).map(({ key, id }) => [
        key,
        id,
      ]),
    )

    return db.transaction((tx) => {
      const counts = {
        added: 0,
        updated: 0,
        texts: 0,
        noRoom: 0,
        lists: 0,
        fullLists: 0,
        sentences: 0,
        noRoomSentences: 0,
      }
      for (const tag of tags) {
        tx.insert(tagsTable)
          .values({ ...tag, userId })
          .onConflictDoNothing()
          .run()
      }
      const { retention } = SettingsService.get(userId, tx)
      for (const word of words) {
        const phraseId = ids.get(keyOf(word))
        // an unknown word without a meaning
        if (phraseId === undefined) damaged++
        else {
          const result = ImportService.mergeWord(
            word,
            phraseId,
            { userId, retention, now },
            tx,
          )
          if (result !== 'same') counts[result]++
        }
      }
      for (const word of knownWords) {
        const phraseId = ids.get(keyOf(word))
        if (phraseId === undefined) damaged++
        // what the app knows about a word of the library is newer
        else if (!ImportService.findCard(phraseId, userId, tx))
          ImportService.markKnown(phraseId, userId, tx)
      }
      for (const { until, ...word } of skippedWords) {
        const phraseId = ids.get(keyOf(word))
        if (phraseId === undefined || until <= now) continue
        tx.insert(skippedPhrasesTable)
          .values({ userId, phraseId, until })
          .onConflictDoNothing()
          .run()
      }
      for (const text of texts) {
        const result = ReaderTextsService.restore(text, userId)
        if (result === 'added') counts.texts++
        if (result === 'full') counts.noRoom++
      }
      for (const list of lists) {
        const result = WordListsService.restore(list, userId, tx)
        if (result.isNew) counts.lists++
        if (result.isFull) counts.fullLists++
      }
      for (const { point, state } of grammar)
        GrammarService.restore({ id: point, state }, userId, tx)
      for (const sentence of grammarSentences) {
        const result = GrammarSentencesService.insert(sentence, userId, tx)
        if (result === 'full') counts.noRoomSentences++
        else if (result !== 'present') counts.sentences++
      }
      for (const item of training) TrainingService.restore(item, userId, tx)
      return { ...counts, damaged }
    })
  }

  /**
   * Words of a file from before a newer edition of the dictionary, whose reading was corrected
   * since. One that AI wrote is another word than that of the dictionary, so it stays.
   */
  private static withNewReadings<
    T extends { charText: string; pinyinText?: string; source?: string },
  >(words: T[]): T[] {
    const entries = Map.groupBy(
      db
        .select({
          charText: phrasesTable.charText,
          pinyinText: phrasesTable.pinyinText,
          isFromDictionary: sql<number>`${isFromDictionary}`,
        })
        .from(phrasesTable)
        .where(
          inArray(
            phrasesTable.charText,
            listed(unique(words.map(({ charText }) => charText))),
          ),
        )
        .all(),
      ({ charText }) => charText,
    )
    return words.map((word) => {
      if (!word.pinyinText || word.source === AI_SOURCE) return word
      const name = {
        charText: word.charText,
        pinyinText: normalizePinyin(word.pinyinText),
      }
      const present = entries.get(word.charText) ?? []
      if (present.some(({ pinyinText }) => pinyinText === name.pinyinText))
        return word
      const pinyinText = newReadingOf(
        name,
        present
          .filter((entry) => entry.isFromDictionary)
          .map((entry) => entry.pinyinText),
      )
      return pinyinText ? { ...word, pinyinText } : word
    })
  }

  /** Such as those from AI search, if the dictionary was built again since. */
  private static async addMissingEntries(words: ReadWord[]) {
    const present = new Set(
      (await PhrasesService.getPhraseIdsFromKeys(words.map(keyOf))).map(
        ({ key }) => key,
      ),
    )
    const missing = words.filter(
      (word) => !present.has(keyOf(word)) && word.definitions.length > 0,
    )
    const toPhrase = (entry: BackupEntry) => ({
      charText: entry.charText,
      pinyinText: entry.pinyinText,
      definitions: entry.definitions,
      example: entry.example,
      measureWord: entry.measureWord,
      source: entry.source,
    })
    await PhrasesService.addPhrases(
      missing.map((word) => ({
        ...toPhrase(word),
        segments: (word.segments ?? []).map((segment, order) => ({
          ...toPhrase(segment),
          pos: segment.pos,
          order,
        })),
      })),
    )
  }

  private static findCard(phraseId: number, userId: string, tx: DbExecutor) {
    return tx
      .select({ id: flashcardsTable.id, note: flashcardsTable.note })
      .from(flashcardsTable)
      .where(
        and(
          eq(flashcardsTable.userId, userId),
          eq(flashcardsTable.phraseId, phraseId),
        ),
      )
      .get()
  }

  private static markKnown(phraseId: number, userId: string, tx: DbExecutor) {
    tx.insert(knownPhrasesTable)
      .values({ userId, phraseId })
      .onConflictDoNothing()
      .run()
  }

  private static mergeWord(
    word: ReadWord,
    phraseId: number,
    {
      userId,
      retention,
      now,
    }: { userId: string; retention: RetentionLevel; now: Date },
    tx: DbExecutor,
  ): 'added' | 'updated' | 'same' {
    const present = ImportService.findCard(phraseId, userId, tx)
    const isNew = !present
    const card = present ?? ImportService.addCard(word, phraseId, userId, tx)

    let hasNewProgress = false
    const rows = tx
      .select()
      .from(flashcardDirectionsTable)
      .where(eq(flashcardDirectionsTable.flashcardId, card.id))
      .all()
    for (const direction of word.directions) {
      const row = rows.find((r) => r.direction === direction.direction)
      if (!row) continue
      const answeredAt = lastAnswerOf(direction)
      const isLater =
        !!answeredAt && (!row.lastReview || answeredAt > row.lastReview)
      if (!isNew && !isLater) continue
      ImportService.saveProgress(
        row.id,
        direction,
        // a skill that was switched in the app stays so
        isNew ? direction.isActive : row.isActive,
        retention,
        tx,
      )
      hasNewProgress = true
    }

    const isNoteTaken = !isNew && !card.note && !!word.note
    if (isNoteTaken)
      tx.update(flashcardsTable)
        .set({ note: word.note, updatedAt: now })
        .where(eq(flashcardsTable.id, card.id))
        .run()
    const hasNewTags = ImportService.addTags(card.id, word.tags, userId, tx)
    // otherwise the user may have forgotten the word since
    if (word.isKnown && (isNew || hasNewProgress))
      ImportService.markKnown(phraseId, userId, tx)

    if (isNew) return 'added'
    return hasNewProgress || isNoteTaken || hasNewTags ? 'updated' : 'same'
  }

  private static addCard(
    { note, noteChangedAt, addedAt }: ReadWord,
    phraseId: number,
    userId: string,
    tx: DbExecutor,
  ) {
    const card = tx
      .insert(flashcardsTable)
      .values({
        phraseId,
        userId,
        note,
        createdAt: addedAt,
        updatedAt: noteChangedAt,
      })
      .returning({ id: flashcardsTable.id, note: flashcardsTable.note })
      .get()
    // for directions that the file lacks
    const { newWordSkills } = SettingsService.get(userId, tx)
    FsrsService.create(card.id, tx, newWordSkills)
    PhraseMaintenance.restorePhrases(eq(phrasesTable.id, phraseId), tx)
    return card
  }

  private static saveProgress(
    directionId: number,
    direction: ReadDirection,
    isActive: boolean,
    retention: RetentionLevel,
    tx: DbExecutor,
  ) {
    const { schedule, logs } = progressOf(direction, retention)
    tx.update(flashcardDirectionsTable)
      .set({ ...schedule, isActive })
      .where(eq(flashcardDirectionsTable.id, directionId))
      .run()
    tx.delete(flashcardReviewLogsTable)
      .where(eq(flashcardReviewLogsTable.flashcardDirectionId, directionId))
      .run()
    // a statement can have only so many values
    for (const some of cluster(logs, 1000)) {
      tx.insert(flashcardReviewLogsTable)
        .values(
          some.map((log) => ({ ...log, flashcardDirectionId: directionId })),
        )
        .run()
    }
  }

  /** Returns whether the card lacked one of them. */
  private static addTags(
    flashcardId: number,
    names: string[],
    userId: string,
    tx: DbExecutor,
  ): boolean {
    let isChanged = false
    for (const name of names) {
      tx.insert(tagsTable).values({ name, userId }).onConflictDoNothing().run()
      const { id: tagId } = tx
        .select({ id: tagsTable.id })
        .from(tagsTable)
        .where(and(eq(tagsTable.userId, userId), eq(tagsTable.name, name)))
        .get()!
      const added = tx
        .insert(flashcardsToTagsTable)
        .values({ flashcardId, tagId })
        .onConflictDoNothing()
        .returning({ tagId: flashcardsToTagsTable.tagId })
        .all()
      if (added.length) isChanged = true
    }
    return isChanged
  }
}
