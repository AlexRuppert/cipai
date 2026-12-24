import { SKILL_NAMES } from '@/lib/flashcard/directions'
import { MILESTONE_KINDS } from '@/lib/statistics/progress'
import { t, type Static } from 'elysia'
import { oneOf } from '../schema'

const day = t.String()

export const StatisticsDto = {
  input: {
    query: t.Object({
      /** Such as Europe/Berlin; decides when a day starts. */
      timeZone: t.String({ minLength: 1, maxLength: 64 }),
    }),
  },
  output: t.Object({
    /** Words for each level of `LEVEL_NAMES`. */
    levels: t.Array(t.Integer()),
    /** Every day up to today, for a year at most and 30 days at least. */
    days: t.Array(t.Object({ day, reviews: t.Integer(), words: t.Integer() })),
    forecast: t.Object({
      dueNow: t.Integer(),
      /** Starts with today, which includes what is overdue. */
      days: t.Array(t.Object({ day, reviews: t.Integer() })),
    }),
    remembered: t.Array(
      t.Object({
        skill: oneOf(SKILL_NAMES),
        answers: t.Integer(),
        remembered: t.Integer(),
      }),
    ),
    /** The chance to remember that the user chose. */
    retention: t.Number(),
    /** Empty without words. */
    growth: t.Array(t.Object({ day, words: t.Integer(), known: t.Integer() })),
    forgotten: t.Object({
      words: t.Array(
        t.Object({
          id: t.Integer(),
          charText: t.String(),
          pinyinText: t.String(),
          definitions: t.Array(t.String()),
          /** Of the answer that was forgotten most. */
          timesForgotten: t.Integer(),
        }),
      ),
      /** Difficult words that are not due, so that they can be practiced now. */
      toPractice: t.Integer(),
    }),
  }),
} as const

export const ProgressDto = {
  output: t.Object({
    /** Null if the user turned encouragement off. */
    progress: t.Nullable(
      t.Object({
        milestones: t.Array(
          t.Object({
            kind: oneOf(MILESTONE_KINDS),
            /** The most so far; it does not fall when a word is forgotten. */
            best: t.Integer(),
            reached: t.Nullable(t.Object({ count: t.Integer(), at: t.Date() })),
            next: t.Nullable(t.Integer()),
          }),
        ),
        /** Days with a review, since Monday and ever. */
        daysLearned: t.Object({ thisWeek: t.Integer(), ever: t.Integer() }),
        /** The days a week that the user chose, or 0. */
        weeklyDays: t.Integer(),
        /** A character that several words of the library have, another one each day. */
        shared: t.Nullable(
          t.Object({
            char: t.String(),
            words: t.Array(t.String()),
            count: t.Integer(),
          }),
        ),
      }),
    ),
  }),
} as const
export namespace ProgressDto {
  export type Output = Static<typeof ProgressDto.output>
}

export namespace StatisticsDto {
  export type Output = Static<typeof StatisticsDto.output>
}
