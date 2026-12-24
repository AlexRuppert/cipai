import { SKILL_NAMES } from '@/lib/flashcard/directions'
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
export namespace StatisticsDto {
  export type Output = Static<typeof StatisticsDto.output>
}
