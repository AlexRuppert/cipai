import { chooseWellKnown } from '@/lib/flashcard/well-known'
import type { FlashcardDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'
import { LibraryService } from './library.service'

/** Words for the end of a longer session, before they are due. */
export abstract class WellKnownService {
  static async choose(
    filter: FlashcardDto.Input.WellKnownQuery,
    userId: string,
  ): Promise<FlashcardDto.Output.WellKnown> {
    const cards = await LibraryService.find(userId, filter)
    const chosen = chooseWellKnown(cards, new Date(), filter.skill)
    const words = await Promise.all(
      chosen.map(async ({ id, skill }) => ({
        skill,
        flashcard: await FlashcardsService.getForReview(id, userId),
      })),
    )
    return words.flatMap(({ skill, flashcard }) =>
      flashcard ? { skill, flashcard } : [],
    )
  }
}
