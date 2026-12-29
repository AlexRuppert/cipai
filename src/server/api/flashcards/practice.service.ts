import db from '@/server/db/connection'
import { flashcardsTable, phrasesTable } from '@/server/db/schema'
import { findSimilar } from '@/lib/flashcard/similar-words'
import type { CardOutline } from '@/lib/flashcard/filter'
import { mainFirst } from '@/lib/dictionary/meanings'
import { canBePracticed, daysBeforeDue } from '@/lib/flashcard/practice'
import { eq } from 'drizzle-orm/sqlite-core/expressions'
import type { FlashcardDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'
import { LibraryService } from './library.service'

/** Extra practice reads cards only: it changes neither schedules nor the history. */
export abstract class PracticeService {
  /**
   * The words that fit the filter, most forgotten first unless another order is given. Words
   * that are due now or soon are left out: their review comes first, and it would count as
   * remembered right after practicing.
   */
  static async list(
    {
      offset = 0,
      limit = Infinity,
      sort = 'forgotten',
      ...filter
    }: FlashcardDto.Input.PracticeQuery,
    userId: string,
  ): Promise<FlashcardDto.Output.PracticePage> {
    const found = await LibraryService.find(userId, filter, sort)
    const cards = PracticeService.notDue(
      found,
      new Date(),
      daysBeforeDue(filter),
    )
    const items = await FlashcardsService.load(
      cards.slice(offset, offset + limit),
      userId,
    )
    const words = PracticeService.words(userId)
    return {
      items: items.map((card) => ({
        ...card,
        similar: findSimilar(card.phrase, words).map(
          ({ explanation, definitions, ...word }) => ({
            ...word,
            definitions: mainFirst({ definitions, explanation }),
          }),
        ),
      })),
      total: cards.length,
    }
  }

  /** Which of the cards practice may take. */
  static notDue(cards: CardOutline[], now: Date, days = 0): CardOutline[] {
    return cards.filter(({ directions }) =>
      canBePracticed(directions, now, days),
    )
  }

  private static words(userId: string) {
    return db
      .select({
        id: phrasesTable.id,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
        definitions: phrasesTable.definitions,
        explanation: phrasesTable.explanation,
      })
      .from(flashcardsTable)
      .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
      .where(eq(flashcardsTable.userId, userId))
      .all()
  }
}
