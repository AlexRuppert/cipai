import { OFTEN_FORGOTTEN } from '@/lib/flashcard/filter'
import { shuffle } from '@/lib/training/certainty'
import db from '@/server/db/connection'
import { listed } from '@/server/db/listed'
import {
  flashcardDirectionsTable,
  flashcardsTable,
  flashcardsToTagsTable,
} from '@/server/db/schema'
import { and, eq, inArray, max } from 'drizzle-orm'
import { mapProp } from '../collection'
import {
  describeWords,
  knownMaterial,
  statusOfOwn,
} from '../flashcards/ai-material'
import { ownWords, type LibraryWord } from '../flashcards/own-words'
import { SuggestionsService } from '../suggestions/suggestions.service'
import type { ReaderDto } from './reader.schema'
import { ReaderTextsService } from './reader-texts.service'

const HINTS = 10
/** Longer entries are sentences that somebody added. */
const MAX_WORD_LENGTH = 4
/** Chosen from this many times as many, so that the next text has other words. */
const VARIETY = 3
/** Between the first and the last answer of one time of learning. */
const RECENT_MS = 12 * 60 * 60 * 1000

const sample = <T>(items: T[], count: number) => shuffle(items).slice(0, count)

/** Chooses the words of the user from which AI writes a text. */
export abstract class ReaderMaterialService {
  static async choose(
    {
      learning,
      source,
      tagIds,
      withNewWords,
      isDaily,
    }: ReaderDto.MaterialInput,
    userId: string,
  ): Promise<ReaderDto.Material> {
    const words = ownWords(userId).filter(
      ({ charText }) => charText.length <= MAX_WORD_LENGTH,
    )
    const hints = withNewWords
      ? (await SuggestionsService.list(userId)).words
      : []
    return {
      hasRoom: isDaily || ReaderTextsService.hasRoom(userId),
      ...knownMaterial(words),
      learning: describeWords(
        ReaderMaterialService.chooseLearning(
          words,
          { learning, source, tagIds, isDaily },
          userId,
        ),
      ),
      hints: mapProp(sample(hints, HINTS), 'charText'),
    }
  }

  private static chooseLearning(
    words: LibraryWord[],
    {
      learning: wanted,
      source,
      tagIds,
      isDaily,
    }: Omit<ReaderDto.MaterialInput, 'withNewWords'>,
    userId: string,
  ): LibraryWord[] {
    if (!wanted) return []
    const cards = ReaderMaterialService.cards(userId)
    const active = words.filter(
      (word) => statusOfOwn(word) === 'learning' && cards.has(word.id),
    )
    // `ownWords` has the best known first and those never reviewed last
    const shaky = [
      ...active.filter(({ isReviewed }) => isReviewed).toReversed(),
      ...active.filter(({ isReviewed }) => !isReviewed),
    ]
    const last = Math.max(
      0,
      ...[...cards.values()].map(({ lastReview }) => lastReview),
    )
    const tagged =
      source === 'tags'
        ? ReaderMaterialService.withTags(tagIds, userId)
        : new Set<number>()
    const fitting = shaky.filter(({ id }) => {
      const card = cards.get(id)!
      if (source === 'forgotten') return card.lapses >= OFTEN_FORGOTTEN
      if (source === 'recent')
        return card.lastReview > 0 && card.lastReview >= last - RECENT_MS
      return source === 'tags' ? tagged.has(id) : true
    })
    // the text of the day takes one tap, so nobody can choose something else for it
    const chosen = isDaily && !fitting.length ? shaky : fitting
    return sample(chosen.slice(0, wanted * VARIETY), wanted)
  }

  /** By word: what is needed of the cards that are not excluded from review. */
  private static cards(userId: string) {
    const directions = flashcardDirectionsTable
    const rows = db
      .select({
        phraseId: flashcardsTable.phraseId,
        lapses: max(directions.lapses),
        lastReview: max(directions.lastReview),
      })
      .from(flashcardsTable)
      .innerJoin(directions, eq(directions.flashcardId, flashcardsTable.id))
      .where(
        and(eq(flashcardsTable.userId, userId), eq(directions.isActive, true)),
      )
      .groupBy(flashcardsTable.phraseId)
      .all()
    return new Map(
      rows.map(({ phraseId, lapses, lastReview }) => [
        phraseId,
        { lapses: lapses ?? 0, lastReview: lastReview?.getTime() ?? 0 },
      ]),
    )
  }

  private static withTags(tagIds: number[], userId: string): Set<number> {
    const rows = db
      .select({ id: flashcardsTable.phraseId })
      .from(flashcardsToTagsTable)
      .innerJoin(
        flashcardsTable,
        eq(flashcardsTable.id, flashcardsToTagsTable.flashcardId),
      )
      .where(
        and(
          eq(flashcardsTable.userId, userId),
          inArray(flashcardsToTagsTable.tagId, listed(tagIds)),
        ),
      )
      .all()
    return new Set(mapProp(rows, 'id'))
  }
}
