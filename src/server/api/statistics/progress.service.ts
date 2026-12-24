import { createCalendar } from '@/lib/statistics/days'
import {
  countDaysLearned,
  findMilestones,
  sharedCharacter,
} from '@/lib/statistics/progress'
import db from '@/server/db/connection'
import { flashcardsTable, phrasesTable } from '@/server/db/schema'
import { eq } from 'drizzle-orm'
import { SettingsService } from '../settings/settings.service'
import type { ProgressDto } from './statistics.schema'
import { StatisticsService } from './statistics.service'

/** Milestones and the week. Nothing is stored, so undo and reset change them too. */
export abstract class ProgressService {
  /** Null if the user turned encouragement off. */
  static get(
    userId: string,
    timeZone: string,
    now = new Date(),
  ): ProgressDto.Output['progress'] {
    const { encouragement, weeklyDays } = SettingsService.get(userId)
    if (!encouragement) return null
    const calendar = createCalendar(timeZone)
    const answers = StatisticsService.answers(userId)
    const words = db
      .select({ id: flashcardsTable.id, charText: phrasesTable.charText })
      .from(flashcardsTable)
      .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
      .where(eq(flashcardsTable.userId, userId))
      .all()
    return {
      milestones: findMilestones(
        words,
        StatisticsService.reviewedDirections(userId),
        answers,
      ),
      daysLearned: countDaysLearned(answers, calendar, now),
      weeklyDays,
      shared: sharedCharacter(words, calendar.dayOf(now)),
    }
  }
}
