import {
  collectCharacters,
  hasReading,
  type Word,
} from '@/lib/suggestions/shared-characters'
import {
  chooseEasiest,
  delayOfEasy,
  explain,
  isUseful,
  levelOfUser,
  MAX_RANK,
  order,
  type Candidate,
  type Reason,
} from '@/lib/suggestions/suggest'
import db from '@/server/db/connection'
import { contains } from '@/server/db/contains'
import { phrasesTable, skippedPhrasesTable } from '@/server/db/schema'
import { isFromDictionary } from '@/server/db/from-dictionary'
import { listed } from '@/server/db/listed'
import { addDays } from 'date-fns'
import { and, between, eq, gt, inArray, lte } from 'drizzle-orm'
import { mapProp } from '../collection'
import {
  PhrasesService,
  withSegments,
} from '../dictionary/phrases/phrases.service'
import { ownTexts, ownWords } from '../flashcards/own-words'
import type { SuggestionsDto } from './suggestions.schema'

/** Enough for one visit; what is taken, known or skipped makes room for others. */
const SUGGESTED = 20
/** To start with, there is more to choose from. */
const SUGGESTED_AT_START = 40
/** "Not now" is not never. */
const SKIP_DAYS = 30
/** Words read at once, the most frequent first. Often one step is enough. */
const STEP = 2500

const OWN_SHOWN = 6
const OTHERS_SHOWN = 3
/** Some of the frequent words with a character are left out, such as names. */
const OTHERS_READ = 40

const wordColumns = {
  id: phrasesTable.id,
  charText: phrasesTable.charText,
  pinyinText: phrasesTable.pinyinText,
}

export abstract class SuggestionsService {
  /** Useful words the user does not have, preferably of characters they know. */
  static async list(userId: string): Promise<SuggestionsDto.List> {
    const own = ownWords(userId)
    const isStart = !own.some(({ hasFlashcards }) => hasFlashcards)
    const known = own.filter(
      ({ isReviewed, isMarked }) => isReviewed || isMarked,
    )
    const characters = collectCharacters(known)
    const userLevel = SuggestionsService.levelOf(known)
    const ownTexts = new Set(mapProp(own, 'charText'))
    const skippedIds = SuggestionsService.skippedIds(userId)
    const limit = isStart ? SUGGESTED_AT_START : SUGGESTED

    let found: { id: number; reason: Reason; order: number }[] = []
    for (let rank = 1; rank <= MAX_RANK; rank += STEP) {
      const last = rank + STEP - 1
      const fitting = SuggestionsService.byRank(rank, last).flatMap((word) => {
        if (ownTexts.has(word.charText) || skippedIds.has(word.id)) return []
        const reason = explain(word, characters)
        if (!reason) return []
        ownTexts.add(word.charText) // its rarer readings would look like a repetition
        return [{ ...word, reason }]
      })
      const useful = SuggestionsService.usefulWords(fitting)
      const next = fitting.flatMap((word) => {
        const hsk = useful.get(word.id)
        if (hsk === undefined) return []
        const delay = delayOfEasy({ hsk, rank: word.rank }, userLevel)
        return [{ ...word, order: order(word, word.reason) * delay }]
      })
      found = [...found, ...next]
        .toSorted((a, b) => a.order - b.order)
        .slice(0, limit)
      // the order is never smaller than the rank, so nothing better can follow
      if (found.length === limit && found.at(-1)!.order <= last) break
    }

    const phrases = await SuggestionsService.load(mapProp(found, 'id'))
    const reasons = new Map(found.map(({ id, reason }) => [id, reason]))
    return {
      isStart,
      words: phrases.map((phrase) => ({
        ...phrase,
        hasFlashcards: false,
        ...reasons.get(phrase.id)!,
      })),
    }
  }

  /** The user's words with a character in this reading, and frequent others. */
  static async wordsWith(
    {
      char,
      pinyin,
      withItself = false,
    }: { char: string; pinyin: string; withItself?: boolean },
    userId: string,
  ): Promise<SuggestionsDto.Character> {
    const hasIt = (word: Word) =>
      (withItself || word.charText !== char) && hasReading(word, char, pinyin)
    const allOwn = ownWords(
      userId,
      ownTexts(userId)
        .filter(({ charText }) => charText.includes(char))
        .map(({ id }) => id),
    )
    const own = allOwn.filter(hasIt)
    // 得 with another reading is another word, unlike the rarer readings of longer ones
    const taken = new Set(
      mapProp(allOwn, 'charText').filter((text) => text !== char),
    )
    for (const { charText } of own) taken.add(charText)

    const fitting = SuggestionsService.frequentWith(char, hasIt).filter(
      (word) => {
        if (taken.has(word.charText)) return false
        if (!isUseful(word.definitions, word.rank)) return false
        taken.add(word.charText)
        return true
      },
    )
    const others = mapProp(chooseEasiest(fitting, OTHERS_SHOWN), 'id')

    const shown = own.slice(0, OWN_SHOWN)
    const withCard = new Set(
      mapProp(
        shown.filter(({ hasFlashcards }) => hasFlashcards),
        'id',
      ),
    )
    const phrases = (
      await SuggestionsService.load([...mapProp(shown, 'id'), ...others])
    ).map((phrase) => ({ ...phrase, hasFlashcards: withCard.has(phrase.id) }))
    return {
      own: phrases.filter(({ id }) => !others.includes(id)),
      ownTotal: own.length,
      others: phrases.filter(({ id }) => others.includes(id)),
    }
  }

  /** Hides a word for a while, or takes that back. Unknown ids are ignored. */
  static setSkipped(phraseId: number, isSkipped: boolean, userId: string) {
    const now = new Date()
    db.transaction((tx) => {
      // also what is over, so that the table stays small
      tx.delete(skippedPhrasesTable)
        .where(
          and(
            eq(skippedPhrasesTable.userId, userId),
            lte(skippedPhrasesTable.until, now),
          ),
        )
        .run()
      tx.delete(skippedPhrasesTable)
        .where(
          and(
            eq(skippedPhrasesTable.userId, userId),
            eq(skippedPhrasesTable.phraseId, phraseId),
          ),
        )
        .run()
      if (!isSkipped) return
      const phrase = tx
        .select({ id: phrasesTable.id })
        .from(phrasesTable)
        .where(eq(phrasesTable.id, phraseId))
        .get()
      if (!phrase) return
      tx.insert(skippedPhrasesTable)
        .values({ userId, phraseId, until: addDays(now, SKIP_DAYS) })
        .run()
    })
  }

  private static skippedIds(userId: string): Set<number> {
    const rows = db
      .select({ id: skippedPhrasesTable.phraseId })
      .from(skippedPhrasesTable)
      .where(
        and(
          eq(skippedPhrasesTable.userId, userId),
          gt(skippedPhrasesTable.until, new Date()),
        ),
      )
      .all()
    return new Set(mapProp(rows, 'id'))
  }

  /** Reads only the search index, which has all of these columns. */
  private static byRank(
    from: number,
    to: number,
  ): (Candidate & { id: number })[] {
    return db
      .select({ ...wordColumns, rank: phrasesTable.rank })
      .from(phrasesTable)
      .where(
        and(
          between(phrasesTable.rank, from, to),
          eq(phrasesTable.isRetired, false),
        ),
      )
      .orderBy(phrasesTable.rank, phrasesTable.id)
      .all()
  }

  private static levelOf(known: { id: number }[]): number {
    if (!known.length) return 0
    return levelOfUser(
      db
        .select({ hsk: phrasesTable.hsk, rank: phrasesTable.rank })
        .from(phrasesTable)
        .where(inArray(phrasesTable.id, listed(mapProp(known, 'id'))))
        .all(),
    )
  }

  /** The useful ones of these words with their official level. */
  private static usefulWords(words: { id: number }[]): Map<number, number> {
    if (!words.length) return new Map()
    const rows = db
      .select({
        id: phrasesTable.id,
        rank: phrasesTable.rank,
        hsk: phrasesTable.hsk,
        definitions: phrasesTable.definitions,
      })
      .from(phrasesTable)
      .where(
        and(
          inArray(phrasesTable.id, mapProp(words, 'id')),
          // not what other users added from AI search
          isFromDictionary,
        ),
      )
      .all()
    return new Map(
      rows
        .filter(({ definitions, rank }) => isUseful(definitions, rank))
        .map(({ id, hsk }) => [id, hsk]),
    )
  }

  /** The first query reads only the search index, so it can look at all words. */
  private static frequentWith(char: string, isWanted: (word: Word) => boolean) {
    const ids = db
      .select(wordColumns)
      .from(phrasesTable)
      .where(
        and(
          contains(phrasesTable.charText, char),
          lte(phrasesTable.rank, MAX_RANK),
          eq(phrasesTable.isRetired, false),
        ),
      )
      .orderBy(phrasesTable.rank)
      .all()
      .filter(isWanted)
      .slice(0, OTHERS_READ)
    if (!ids.length) return []
    return db
      .select({
        ...wordColumns,
        rank: phrasesTable.rank,
        hsk: phrasesTable.hsk,
        definitions: phrasesTable.definitions,
      })
      .from(phrasesTable)
      .where(
        and(inArray(phrasesTable.id, mapProp(ids, 'id')), isFromDictionary),
      )
      .orderBy(phrasesTable.rank)
      .all()
  }

  /** In the order of the ids. */
  private static async load(ids: number[]) {
    if (!ids.length) return []
    const phrases = await db.query.phrasesTable.findMany({
      where: { id: { in: ids } },
      with: withSegments,
    })
    const byId = new Map(phrases.map((phrase) => [phrase.id, phrase]))
    return ids
      .flatMap((id) => byId.get(id) ?? [])
      .map((phrase) => PhrasesService.mapDbToDtoPhrase(phrase))
  }
}
