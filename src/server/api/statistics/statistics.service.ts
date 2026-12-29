import { mainFirst } from '@/lib/dictionary/meanings'
import { inPractice } from '@/lib/flashcard/directions'
import {
  DIFFICULT,
  matchesFilter,
  sortCards,
  timesForgotten,
  type CardOutline,
} from '@/lib/flashcard/filter'
import { RETENTION } from '@/lib/settings/user-settings'
import {
  createCalendar,
  shiftDay,
  weekday,
  type Day,
} from '@/lib/statistics/days'
import {
  countDays,
  countLevels,
  countRemembered,
  forecast,
  growth,
  type Answer,
} from '@/lib/statistics/statistics'
import db from '@/server/db/connection'
import {
  flashcardDirectionsTable,
  flashcardReviewLogsTable,
  flashcardsTable,
} from '@/server/db/schema'
import { and, eq, gt, notExists, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { FlashcardsService } from '../flashcards/flashcards.service'
import { LibraryService } from '../flashcards/library.service'
import { PracticeService } from '../flashcards/practice.service'
import { SettingsService } from '../settings/settings.service'
import type { StatisticsDto } from './statistics.schema'

const DAYS_AT_LEAST = 30
/** With the current one, so that a year has whole weeks. */
const WEEKS_AT_MOST = 52
const FORECAST_DAYS = 28
const REMEMBERED_DAYS = 90
const FORGOTTEN_WORDS = 5

/** Everything is calculated from the cards and the history, so undo changes it too. */
export abstract class StatisticsService {
  static async get(
    userId: string,
    timeZone: string,
    now = new Date(),
  ): Promise<StatisticsDto.Output> {
    const calendar = createCalendar(timeZone)
    const today = calendar.dayOf(now)
    const cards = await LibraryService.find(userId)
    const answers = StatisticsService.answers(userId)
    const rememberedSince = calendar.startOf(shiftDay(today, -REMEMBERED_DAYS))

    return {
      levels: countLevels(cards),
      days: countDays(
        answers,
        calendar.days(firstDay(answers, calendar.dayOf, today), today),
      ),
      forecast: forecast(
        cards,
        calendar.days(today, shiftDay(today, FORECAST_DAYS)),
        now,
      ),
      remembered: countRemembered(answers, rememberedSince.toISOString()),
      retention: RETENTION[SettingsService.get(userId).retention],
      growth: growth(
        cards,
        StatisticsService.reviewedDirections(userId),
        answers,
        calendar,
        today,
      ),
      forgotten: await StatisticsService.forgotten(cards, userId, now),
    }
  }

  /** The whole history of the user, by direction and then by time. */
  static answers(userId: string): Answer[] {
    return (
      db
        .select({
          cardId: flashcardsTable.id,
          directionId: flashcardDirectionsTable.id,
          direction: flashcardDirectionsTable.direction,
          rating: flashcardReviewLogsTable.rating,
          state: flashcardReviewLogsTable.state,
          reviewedAt: sql<string>`${flashcardReviewLogsTable.reviewedAt}`,
          elapsedDays: flashcardReviewLogsTable.elapsedDays,
          scheduledDays: flashcardReviewLogsTable.scheduledDays,
          stabilityBefore: sql<
            number | null
          >`json_extract(${flashcardReviewLogsTable.scheduleBefore}, '$.stability')`,
        })
        .from(flashcardsTable)
        .innerJoin(
          flashcardDirectionsTable,
          eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
        )
        .innerJoin(
          flashcardReviewLogsTable,
          eq(
            flashcardReviewLogsTable.flashcardDirectionId,
            flashcardDirectionsTable.id,
          ),
        )
        .where(eq(flashcardsTable.userId, userId))
        // the order of the indexes, so that nothing has to be sorted
        .orderBy(
          flashcardsTable.phraseId,
          flashcardDirectionsTable.direction,
          flashcardReviewLogsTable.id,
        )
        .all()
    )
  }

  /** Those turned on, and all of an excluded word, which keeps what was learned. */
  static reviewedDirections(userId: string) {
    const others = alias(flashcardDirectionsTable, 'others')
    const active = db
      .select({ id: others.id })
      .from(others)
      .where(
        and(
          eq(others.flashcardId, flashcardDirectionsTable.flashcardId),
          eq(others.isActive, true),
        ),
      )
    return db
      .select({
        id: flashcardDirectionsTable.id,
        cardId: flashcardDirectionsTable.flashcardId,
        stability: flashcardDirectionsTable.stability,
        lastReview: flashcardDirectionsTable.lastReview,
      })
      .from(flashcardDirectionsTable)
      .innerJoin(
        flashcardsTable,
        eq(flashcardDirectionsTable.flashcardId, flashcardsTable.id),
      )
      .where(
        and(
          eq(flashcardsTable.userId, userId),
          or(eq(flashcardDirectionsTable.isActive, true), notExists(active)),
          gt(flashcardDirectionsTable.reps, 0),
        ),
      )
      .all()
  }

  /** The words that extra practice is meant for, most forgotten first. */
  private static async forgotten(
    cards: CardOutline[],
    userId: string,
    now: Date,
  ) {
    const difficult = sortCards(
      cards.filter((card) => matchesFilter(card, DIFFICULT)),
      'forgotten',
    )
    const shown = difficult.slice(0, FORGOTTEN_WORDS)
    const words = await FlashcardsService.load(shown, userId)
    return {
      words: words.map(({ id, phrase, directions }) => ({
        id,
        charText: phrase.charText,
        pinyinText: phrase.pinyinText,
        definitions: mainFirst(phrase),
        timesForgotten: timesForgotten(inPractice(directions)),
      })),
      toPractice: PracticeService.notDue(difficult, now).length,
    }
  }
}

/** The first review, but within the limits for the days that are shown. */
function firstDay(
  answers: Answer[],
  dayOf: (date: Date) => Day,
  today: Day,
): Day {
  const first = answers.reduce<string | null>(
    (min, { reviewedAt }) => (min && min <= reviewedAt ? min : reviewedAt),
    null,
  )
  const latest = shiftDay(today, 1 - DAYS_AT_LEAST)
  const earliest = shiftDay(today, -weekday(today) - 7 * (WEEKS_AT_MOST - 1))
  const day = first ? dayOf(new Date(first)) : latest
  return day < earliest ? earliest : day > latest ? latest : day
}
