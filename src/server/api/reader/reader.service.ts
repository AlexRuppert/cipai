import { inPractice } from '@/lib/flashcard/directions'
import { levelOf } from '@/lib/flashcard/filter'
import {
  findCandidates,
  spellingsOf,
  splitText,
  type FoundWord,
} from '@/lib/reader/split-text'
import db from '@/server/db/connection'
import { knownPhrasesTable, phrasesTable } from '@/server/db/schema'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { mapProp } from '../collection'
import {
  PhrasesService,
  withSegments,
} from '../dictionary/phrases/phrases.service'
import { FlashcardsService } from '../flashcards/flashcards.service'
import type { ReaderDto } from './reader.schema'

/** One parameter for any number of values. */
const listed = (values: (string | number)[]) =>
  sql`(SELECT value FROM json_each(${JSON.stringify(values)}))`

export abstract class ReaderService {
  /** The words of a text that was split, with what the user knows of them. */
  static async read(
    { tokens }: ReturnType<typeof ReaderService.split>,
    userId: string,
  ): Promise<ReaderDto.Output> {
    const ids = new Set(tokens.flatMap(({ wordIds }) => wordIds ?? []))
    return { tokens, words: await ReaderService.load([...ids], userId) }
  }

  /** Cuts a text into words of the dictionary, with the likely one for each token. */
  static split(text: string) {
    const parts = findCandidates(text)
    const spellings = new Set(parts.candidates.flatMap((c) => c.spellings))
    const found = Map.groupBy(
      ReaderService.findWords([...spellings]),
      ({ charText }) => charText,
    )
    const tokens = splitText(parts, found)
    const byId = new Map(
      [...found.values()].flat().map((word) => [word.id, word]),
    )
    const words = tokens.map(({ wordIds }) => byId.get(wordIds?.[0] ?? -1))
    return { tokens, words }
  }

  /** Looks up single words, such as those of a list, with all their readings. */
  static async findListed(
    words: string[],
    userId: string,
  ): Promise<ReaderDto.Found> {
    const spellings = words.map(spellingsOf)
    const found = Map.groupBy(
      ReaderService.findWords([...new Set(spellings.flat())], true),
      ({ charText }) => charText,
    )
    const ids = spellings.map((forms) =>
      mapProp(
        forms
          .flatMap((form) => found.get(form) ?? [])
          .toSorted((a, b) => a.rank - b.rank),
        'id',
      ),
    )
    const all = [...new Set(ids.flat())]
    return { ids, words: await ReaderService.load(all, userId) }
  }

  private static findWords(
    spellings: string[],
    withSentences = false,
  ): FoundWord[] {
    return db
      .select({
        id: phrasesTable.id,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
        rank: phrasesTable.rank,
      })
      .from(phrasesTable)
      .where(
        and(
          sql`${phrasesTable.charText} IN ${listed(spellings)}`,
          eq(phrasesTable.isRetired, false),
          // a sentence that somebody added from AI search is not a word
          withSentences
            ? undefined
            : sql`(${phrasesTable.type} = 'word' OR length(${phrasesTable.charText}) <= 4)`,
        ),
      )
      .orderBy(phrasesTable.rank, phrasesTable.id)
      .all()
  }

  private static async load(
    ids: number[],
    userId: string,
  ): Promise<ReaderDto.Word[]> {
    if (!ids.length) return []
    const phrases = await db.query.phrasesTable.findMany({
      where: { id: { in: ids } },
      with: withSegments,
    })
    const levels = await ReaderService.levels(ids, userId)
    const known = ReaderService.findKnown(ids, userId)
    return phrases.map((phrase) => ({
      ...PhrasesService.mapDbToDtoPhrase(phrase),
      hasFlashcards: levels.has(phrase.id),
      level: levels.get(phrase.id) ?? null,
      isKnown: known.has(phrase.id),
    }))
  }

  /** Those of the words that the user said they know. */
  private static findKnown(ids: number[], userId: string): Set<number> {
    return new Set(
      mapProp(
        db
          .select({ id: knownPhrasesTable.phraseId })
          .from(knownPhrasesTable)
          .where(
            and(
              eq(knownPhrasesTable.userId, userId),
              inArray(knownPhrasesTable.phraseId, ids),
            ),
          )
          .all(),
        'id',
      ),
    )
  }

  /** How well the user can read each of these words that is in their library. */
  static async levels(
    ids: number[],
    userId: string,
  ): Promise<Map<number, number>> {
    const cards = await db.query.flashcardsTable.findMany({
      where: { userId, phraseId: { in: ids } },
      columns: { phraseId: true },
      with: { flashcardDirectionsTable: true },
    })
    return new Map(
      cards.map(({ phraseId, flashcardDirectionsTable: directions }) => {
        const reading = inPractice(directions, 'Read')
        // someone who turned Read off may still know the word from listening
        return [
          phraseId,
          levelOf(reading.length ? reading : inPractice(directions)),
        ]
      }),
    )
  }

  /**
   * Remembers that the user knows these words and adds them to the library, or takes both
   * back. Unknown ids are ignored. Returns how well each word is known afterwards.
   */
  static async setKnown(
    phraseIds: number[],
    isKnown: boolean,
    userId: string,
  ): Promise<ReaderDto.Levels> {
    if (isKnown) ReaderService.markKnown(phraseIds, userId)
    else ReaderService.unmarkKnown(phraseIds, userId)
    const levels = await ReaderService.levels(phraseIds, userId)
    return phraseIds.map((id) => ({ id, level: levels.get(id) ?? null }))
  }

  private static unmarkKnown(phraseIds: number[], userId: string) {
    db.transaction((tx) => {
      const marked = tx
        .delete(knownPhrasesTable)
        .where(
          and(
            eq(knownPhrasesTable.userId, userId),
            inArray(knownPhrasesTable.phraseId, phraseIds),
          ),
        )
        .returning({ id: knownPhrasesTable.phraseId })
        .all()
      FlashcardsService.removeUntouchedKnown(mapProp(marked, 'id'), userId)
    })
  }

  private static markKnown(phraseIds: number[], userId: string) {
    db.transaction((tx) => {
      const existing = tx
        .select({ phraseId: phrasesTable.id })
        .from(phrasesTable)
        .where(inArray(phrasesTable.id, phraseIds))
        .all()
      if (!existing.length) return
      tx.insert(knownPhrasesTable)
        .values(existing.map(({ phraseId }) => ({ userId, phraseId })))
        .onConflictDoNothing()
        .run()
      const isExisting = new Set(mapProp(existing, 'phraseId'))
      FlashcardsService.addKnown(
        [...new Set(phraseIds)].filter((id) => isExisting.has(id)),
        userId,
      )
    })
  }
}
