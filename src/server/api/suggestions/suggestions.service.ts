import {
  collectCharacters,
  hasReading,
} from '@/lib/suggestions/shared-characters'
import {
  explain,
  isUseful,
  MAX_RANK,
  order,
  type Candidate,
  type Reason,
} from '@/lib/suggestions/suggest'
import db from '@/server/db/connection'
import { contains } from '@/server/db/contains'
import {
  flashcardDirectionsTable,
  flashcardsTable,
  knownPhrasesTable,
  ORIGINAL_SOURCE,
  phrasesTable,
  skippedPhrasesTable,
} from '@/server/db/schema'
import { addDays } from 'date-fns'
import { and, between, desc, eq, gt, inArray, lte, max } from 'drizzle-orm'
import { mapProp } from '../collection'
import {
  PhrasesService,
  withSegments,
} from '../dictionary/phrases/phrases.service'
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

interface OwnWord {
  id: number
  charText: string
  pinyinText: string
  /** Reviewed at least once, or marked as known. */
  isKnown: boolean
  hasFlashcards: boolean
}

const wordColumns = {
  id: phrasesTable.id,
  charText: phrasesTable.charText,
  pinyinText: phrasesTable.pinyinText,
}

export abstract class SuggestionsService {
  /** Useful words the user does not have, preferably of characters they know. */
  static async list(userId: string): Promise<SuggestionsDto.List> {
    const own = SuggestionsService.ownWords(userId)
    const isStart = !own.some(({ hasFlashcards }) => hasFlashcards)
    const characters = collectCharacters(own.filter((word) => word.isKnown))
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
        return [{ ...word, reason, order: order(word, reason) }]
      })
      const useful = SuggestionsService.usefulIds(fitting)
      found = [...found, ...fitting.filter(({ id }) => useful.has(id))]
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
    char: string,
    pinyin: string,
    userId: string,
  ): Promise<SuggestionsDto.Character> {
    const hasIt = (word: { charText: string; pinyinText: string }) =>
      word.charText !== char && hasReading(word, char, pinyin)
    const allOwn = SuggestionsService.ownWords(userId, char)
    const own = allOwn.filter(hasIt)
    const ownTexts = new Set(mapProp(allOwn, 'charText'))

    const others: number[] = []
    for (const word of SuggestionsService.frequentWith(char)) {
      if (others.length === OTHERS_SHOWN) break
      if (ownTexts.has(word.charText) || !hasIt(word)) continue
      if (!isUseful(word.definitions, word.rank)) continue
      ownTexts.add(word.charText)
      others.push(word.id)
    }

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

  /** The words of the library, the best known first, then those marked as known. */
  private static ownWords(userId: string, char?: string): OwnWord[] {
    const hasChar = char ? contains(phrasesTable.charText, char) : undefined
    const stability = max(flashcardDirectionsTable.stability)
    const cards = db
      .select({ ...wordColumns, reps: max(flashcardDirectionsTable.reps) })
      .from(flashcardsTable)
      .innerJoin(phrasesTable, eq(phrasesTable.id, flashcardsTable.phraseId))
      .innerJoin(
        flashcardDirectionsTable,
        eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
      )
      .where(and(eq(flashcardsTable.userId, userId), hasChar))
      .groupBy(flashcardsTable.id)
      .orderBy(desc(stability), flashcardsTable.id)
      .all()
    const marked = db
      .select(wordColumns)
      .from(knownPhrasesTable)
      .innerJoin(phrasesTable, eq(phrasesTable.id, knownPhrasesTable.phraseId))
      .where(and(eq(knownPhrasesTable.userId, userId), hasChar))
      .orderBy(phrasesTable.rank)
      .all()
    const markedIds = new Set(mapProp(marked, 'id'))
    const cardIds = new Set(mapProp(cards, 'id'))
    return [
      ...cards.map(({ reps, ...word }) => ({
        ...word,
        isKnown: (reps ?? 0) > 0 || markedIds.has(word.id),
        hasFlashcards: true,
      })),
      ...marked
        .filter(({ id }) => !cardIds.has(id))
        .map((word) => ({ ...word, isKnown: true, hasFlashcards: false })),
    ]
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

  private static usefulIds(words: { id: number }[]): Set<number> {
    if (!words.length) return new Set()
    const rows = db
      .select({
        id: phrasesTable.id,
        rank: phrasesTable.rank,
        definitions: phrasesTable.definitions,
      })
      .from(phrasesTable)
      .where(
        and(
          inArray(phrasesTable.id, mapProp(words, 'id')),
          // not what other users added from AI search
          eq(phrasesTable.source, ORIGINAL_SOURCE),
        ),
      )
      .all()
    return new Set(
      mapProp(
        rows.filter(({ definitions, rank }) => isUseful(definitions, rank)),
        'id',
      ),
    )
  }

  private static frequentWith(char: string) {
    const ids = db
      .select({ id: phrasesTable.id })
      .from(phrasesTable)
      .where(
        and(
          contains(phrasesTable.charText, char),
          lte(phrasesTable.rank, MAX_RANK),
          eq(phrasesTable.isRetired, false),
        ),
      )
      .orderBy(phrasesTable.rank)
      .limit(OTHERS_READ)
      .all()
    if (!ids.length) return []
    return db
      .select({
        ...wordColumns,
        rank: phrasesTable.rank,
        definitions: phrasesTable.definitions,
      })
      .from(phrasesTable)
      .where(
        and(
          inArray(phrasesTable.id, mapProp(ids, 'id')),
          eq(phrasesTable.source, ORIGINAL_SOURCE),
        ),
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
