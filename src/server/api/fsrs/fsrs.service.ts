import db, { type DbExecutor } from '@/server/db/connection'
import {
  CardDirectionEnum,
  flashcardDirectionsTable,
  flashcardReviewLogsTable,
  FsrsStateEnum,
  type FsrsRating,
} from '@/server/db/schema'
import { eq, inArray } from 'drizzle-orm'
import {
  DefaultScheduler,
  Rating,
  State,
  type DefaultSchedulerCard,
} from 'ts-fsrs'
import { RETENTION, type RetentionLevel } from '@/lib/settings/user-settings'
import type { FlashcardDirectionsDto } from './fsrs.schema'

/** Limits how long one mistake can hide a word. */
const MAX_INTERVAL_DAYS = 360

/**
 * Deliberate override of FSRS: a first Easy counts as Good for the memory values, but
 * waits up to this long. At 90% retention FSRS alone would wait about 54 days on the word
 * of a single answer, and even then the review after that would be 144 days away.
 */
const MAX_FIRST_EASY_DAYS = 14

const DAY_MS = 86_400_000

const createScheduler = (level: RetentionLevel) =>
  DefaultScheduler({
    version: 'FSRS-7',
    desiredRetention: RETENTION[level],
    maximumInterval: MAX_INTERVAL_DAYS,
  })
const schedulers = {
  relaxed: await createScheduler('relaxed'),
  normal: await createScheduler('normal'),
  thorough: await createScheduler('thorough'),
} satisfies Record<RetentionLevel, unknown>

/** What a new or reset direction looks like; the same at every retention. */
const newSchedule = () => toColumns(schedulers.normal.newCard())

const GRADES = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
} as const satisfies Record<FsrsRating, Rating>

const SCHEDULE_STATUS = {
  [State.New]: 'new',
  [State.Learning]: 'learning',
  [State.Review]: 'review',
  [State.Relearning]: 'learning',
} as const

type Direction = FlashcardDirectionsDto.Row.Select
type Schedule = ReturnType<typeof toColumns>

/** The columns of a direction that describe its schedule. */
function toColumns(card: DefaultSchedulerCard) {
  return {
    due: card.dueAt,
    stability: card.stability,
    stabilityFast: card.stabilityFast,
    difficulty: card.difficulty,
    scheduledDays: card.scheduledDays,
    learningSteps: card.learningStep,
    reps: card.reps,
    lapses: card.lapses,
    state: FsrsStateEnum[card.state],
    lastReview: card.lastReviewAt,
  }
}

function toCard(row: Omit<Direction, 'flashcardId'>): DefaultSchedulerCard {
  const state = FsrsStateEnum.indexOf(row.state) as State
  return {
    cardId: String(row.id),
    dueAt: row.due,
    stability: row.stability,
    stabilityFast: row.stabilityFast,
    difficulty: row.difficulty,
    scheduledDays: row.scheduledDays,
    learningStep: row.learningSteps,
    reps: row.reps,
    lapses: row.lapses,
    state,
    scheduleStatus: SCHEDULE_STATUS[state],
    lastReviewAt: row.lastReview,
  }
}

export abstract class FsrsService {
  /** Synchronous, so it can run inside a transaction. */
  static create(flashcardId: number, executor: DbExecutor = db) {
    const schedule = newSchedule()
    executor
      .insert(flashcardDirectionsTable)
      .values(
        CardDirectionEnum.map((direction) => ({
          flashcardId,
          direction,
          isActive: true,
          ...schedule,
        })),
      )
      .onConflictDoNothing()
      .run()
  }

  /** Calculates the effect of a rating without saving it. */
  static schedule(
    row: Omit<Direction, 'flashcardId'>,
    rating: FsrsRating,
    at: Date,
    retention: RetentionLevel,
  ) {
    // FSRS fails for a time before the last review, as after a correction of the clock
    const now = row.lastReview && row.lastReview > at ? row.lastReview : at
    const scheduler = schedulers[retention]
    const review = (grade: FsrsRating) =>
      toColumns(
        scheduler.review({ card: toCard(row), grade: GRADES[grade], now }).card,
      )
    const schedule = review(rating)
    if (row.reps === 0 && rating === 'easy') {
      const { stability, stabilityFast, difficulty } = review('good')
      const days = Math.min(schedule.scheduledDays, MAX_FIRST_EASY_DAYS)
      Object.assign(schedule, {
        stability,
        stabilityFast,
        difficulty,
        scheduledDays: days,
        due: new Date(now.getTime() + days * DAY_MS),
      })
    }
    return {
      schedule,
      log: {
        rating,
        reviewedAt: now,
        elapsedDays: row.lastReview
          ? scheduler.chrono.difference(row.lastReview, now)
          : 0,
        // the interval that ended with this review, not the new one
        scheduledDays: row.scheduledDays,
        state: row.state,
        stateAfter: schedule.state,
      },
    }
  }

  /** Days until the next review after each rating the user can choose. */
  static intervals(
    row: Omit<Direction, 'flashcardId'>,
    now: Date,
    retention: RetentionLevel,
  ) {
    const days = (rating: FsrsRating) =>
      FsrsService.schedule(row, rating, now, retention).schedule.scheduledDays
    return { again: days('again'), good: days('good'), easy: days('easy') }
  }

  /** Starts over: as if the directions had never been reviewed. */
  static reset(ids: number[], executor: DbExecutor) {
    executor
      .delete(flashcardReviewLogsTable)
      .where(inArray(flashcardReviewLogsTable.flashcardDirectionId, ids))
      .run()
    executor
      .update(flashcardDirectionsTable)
      .set(newSchedule())
      .where(inArray(flashcardDirectionsTable.id, ids))
      .run()
  }

  /**
   * Takes back the last rating by repeating all earlier ones from the history, so no
   * copy of the previous schedule is needed. Returns false if the history is incomplete.
   */
  static undo(row: Direction, executor: DbExecutor): boolean {
    const logs = executor
      .select()
      .from(flashcardReviewLogsTable)
      .where(eq(flashcardReviewLogsTable.flashcardDirectionId, row.id))
      .orderBy(flashcardReviewLogsTable.id)
      .all()
    const last = logs.pop()
    if (!last || logs.length !== row.reps - 1) return false

    // a direction without earlier ratings becomes new and due now
    let schedule: Schedule = newSchedule()
    for (const { rating, reviewedAt } of logs) {
      schedule = FsrsService.schedule(
        { ...row, ...schedule },
        rating,
        reviewedAt,
        'normal', // changes only intervals and states, which are replaced below
      ).schedule
    }
    if (schedule.lastReview) {
      // What really applied, even if the user's retention or the rules changed since then.
      schedule.state = last.state
      schedule.scheduledDays = last.scheduledDays
      schedule.due = new Date(
        schedule.lastReview.getTime() + last.scheduledDays * DAY_MS,
      )
    }
    executor
      .update(flashcardDirectionsTable)
      .set(schedule)
      .where(eq(flashcardDirectionsTable.id, row.id))
      .run()
    executor
      .delete(flashcardReviewLogsTable)
      .where(eq(flashcardReviewLogsTable.id, last.id))
      .run()
    return true
  }

  /** Sets when directions that were locked so far come up for the first time. */
  static unlock(ids: number[], due: Date, executor: DbExecutor) {
    if (!ids.length) return
    executor
      .update(flashcardDirectionsTable)
      .set({ due })
      .where(inArray(flashcardDirectionsTable.id, ids))
      .run()
  }

  /** Reschedules a direction and adds the rating to its history. */
  static review(
    row: Direction,
    rating: FsrsRating,
    now: Date,
    retention: RetentionLevel,
    executor: DbExecutor,
  ) {
    const { schedule, log } = FsrsService.schedule(row, rating, now, retention)
    executor
      .update(flashcardDirectionsTable)
      .set(schedule)
      .where(eq(flashcardDirectionsTable.id, row.id))
      .run()
    executor
      .insert(flashcardReviewLogsTable)
      .values({ flashcardDirectionId: row.id, ...log })
      .run()
    return { ...row, ...schedule }
  }
}
