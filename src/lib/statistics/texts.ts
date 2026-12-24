import type { StatisticsDto } from '@/server/api/statistics/statistics.schema'
import { format, parseISO } from 'date-fns'
import { KNOWN_LEVEL } from '../flashcard/knowledge'
import type { DayCount, Remembered } from './statistics'
import { weekday, type Day } from './days'

/** Such as "24 Dec". */
export const shortDay = (day: Day) => format(parseISO(day), 'd MMM')

/** Such as "Thu, 24 Dec". */
export const longDay = (day: Day) => format(parseISO(day), 'EEE, d MMM')

/** Such as "24 Dec 2026". */
export const fullDay = (day: Day) => format(parseISO(day), 'd MMM yyyy')

export const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en')} ${n === 1 ? one : many}`

export const sumReviews = (days: { reviews: number }[]) =>
  days.reduce((sum, { reviews }) => sum + reviews, 0)

/** Weeks from Monday on, named by their first day; the first may be incomplete. */
export function byWeek(days: DayCount[]): { day: Day; reviews: number }[] {
  const weeks: { day: Day; reviews: number }[] = []
  for (const { day, reviews } of days) {
    if (!weeks.length || weekday(day) === 0) weeks.push({ day, reviews: 0 })
    weeks.at(-1)!.reviews += reviews
  }
  return weeks
}

export function headline({ levels, days, forecast }: StatisticsDto.Output) {
  const total = levels.reduce((sum, words) => sum + words, 0)
  const known = levels.slice(KNOWN_LEVEL).reduce((sum, n) => sum + n, 0)
  return {
    total,
    known,
    lastWeek: sumReviews(days.slice(-7)),
    nextWeek: sumReviews(forecast.days.slice(0, 7)),
    hasReviews: total > levels[0]! || sumReviews(days) > 0,
  }
}

/** With fewer answers, chance alone moves the share by 10% and more. */
export const ENOUGH_ANSWERS = 20

/**
 * Says how the share compares with the choice of the user. A difference counts only if
 * chance would rarely cause it: two standard errors.
 */
export function describeRemembered(
  { answers, remembered }: Remembered,
  retention: number,
): { share: number | null; text: string } {
  if (answers < ENOUGH_ANSWERS) {
    const soFar = answers ? `${count(answers, 'answer')} so far` : 'No answers'
    return {
      share: null,
      text: `${soFar}; it takes ${ENOUGH_ANSWERS} to tell`,
    }
  }
  const share = remembered / answers
  const chance = 2 * Math.sqrt((retention * (1 - retention)) / answers)
  const verdict =
    share < retention - chance
      ? 'less often than you chose'
      : share > retention + chance
        ? 'more often than you chose'
        : 'about as often as you chose'
  return { share, text: `${verdict}, from ${count(answers, 'answer')}` }
}
