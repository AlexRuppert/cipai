import db from '@/server/db/connection'
import { flashcardsTable, phrasesTable } from '@/server/db/schema'
import { findSimilar } from '@/lib/flashcard/similar-words'
import { inPractice } from '@/lib/flashcard/directions'
import { nextDue } from '@/lib/flashcard/knowledge'
import { eq } from 'drizzle-orm/sqlite-core/expressions'
import type { FlashcardDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'

/** Extra practice reads cards only: it changes neither schedules nor the history. */
export abstract class PracticeService {
  /**
   * The words that fit the filter, most forgotten first. Words that are due are left out:
   * their review comes first, and it would count as remembered right after practicing.
   */
  static async list(
    {
      offset = 0,
      limit = Infinity,
      ...filter
    }: FlashcardDto.Input.PracticeQuery,
    userId: string,
  ): Promise<FlashcardDto.Output.PracticePage> {
    const now = new Date()
    const cards = (
      await FlashcardsService.find(userId, filter, 'forgotten')
    ).filter(({ directions }) => {
      const due = nextDue(directions)
      return (
        due && due > now && inPractice(directions).some(({ reps }) => reps > 0)
      )
    })
    const items = await FlashcardsService.load(
      cards.slice(offset, offset + limit),
      userId,
    )
    const words = PracticeService.words(userId)
    return {
      items: items.map((card) => ({
        ...card,
        similar: findSimilar(card.phrase, words),
      })),
      total: cards.length,
    }
  }

  private static words(userId: string) {
    return db
      .select({
        id: phrasesTable.id,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
        definitions: phrasesTable.definitions,
      })
      .from(flashcardsTable)
      .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
      .where(eq(flashcardsTable.userId, userId))
      .all()
  }
}
