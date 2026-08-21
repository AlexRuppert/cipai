import db from '@/server/db/connection'
import {
  CardDirectionEnum,
  flashcardDirectionsTable,
  FsrsStateEnum,
} from '@/server/db/schema'
import { createEmptyCard } from 'ts-fsrs'

export abstract class FsrsService {
  private static createCard() {
    return createEmptyCard()
  }

  static async create(flashcardId: number) {
    const flashcardDirectionsValues = CardDirectionEnum.map((direction) => {
      const card = FsrsService.createCard()
      return {
        flashcardId,
        direction,
        isActive: true,
        due: new Date(card.due),
        stability: card.stability,
        difficulty: card.difficulty,
        scheduledDays: card.scheduled_days,
        learningSteps: card.learning_steps,
        reps: card.reps,
        lapses: card.lapses,
        state: FsrsStateEnum[card.state],
        lastReview: card.last_review ? new Date(card.last_review) : null,
      }
    })

    await db
      .insert(flashcardDirectionsTable)
      .values(flashcardDirectionsValues)
      .onConflictDoNothing()
  }
}
