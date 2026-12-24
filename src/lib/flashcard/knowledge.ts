import { differenceInCalendarDays, format } from 'date-fns'
import { inPractice, type Progress, type Skill } from './directions'

interface Direction extends Progress {
  due: Date
}

export const LEVEL_NAMES = [
  'New',
  'Shaky',
  'Familiar',
  'Solid',
  'Strong',
] as const

/** From this level on, "Familiar", a word counts as known: it lasts for a week or longer. */
export const KNOWN_LEVEL = 2

/** Background classes for the levels; "New" has none. */
export const LEVEL_COLORS = [
  '',
  'bg-rose-400',
  'bg-amber-400',
  'bg-lime-400',
  'bg-emerald-400',
]

/** Days a memory must last for each level above "Shaky". */
const LEVEL_DAYS = [7, 30, 120]

/**
 * How well an answer is known, as an index of `LEVEL_NAMES`. FSRS stability is the number
 * of days until the chance to remember drops to 90%. The steps are chosen so that each
 * Good given on time adds about one level; a forgotten answer falls back.
 */
export function knowledgeLevel(direction: {
  reps: number
  stability: number
}): number {
  if (direction.reps === 0) return 0
  return 1 + LEVEL_DAYS.filter((days) => direction.stability >= days).length
}

/**
 * When the word, or one skill of it, comes up next. Null if every direction is turned off
 * or, for a skill, still locked.
 */
export function nextDue(directions: Direction[], skill?: Skill): Date | null {
  const times = inPractice(directions, skill).map((d) => d.due.getTime())
  return times.length ? new Date(Math.min(...times)) : null
}

/** Short, by calendar day: "Due", "Today", "Tomorrow" or "in 5 days". */
export function dueLabel(due: Date, now = new Date()): string {
  if (due <= now) return 'Due'
  const days = differenceInCalendarDays(due, now)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `in ${days} days`
}

function dayHeading(due: Date, now: Date): string {
  if (due <= now) return 'Due now'
  const days = differenceInCalendarDays(due, now)
  if (days === 0) return 'Later today'
  if (days === 1) return 'Tomorrow'
  return format(due, 'EEEE, d MMMM')
}

/**
 * Sorts cards by their next review, or that of one skill, and gives the first one of each
 * day a heading. A card whose skill was just locked by a reset stays.
 */
export function groupByDay<T extends { directions: Direction[] }>(
  cards: T[],
  now = new Date(),
  skill?: Skill,
): { card: T; heading: string | null }[] {
  let previous: string | null = null
  return cards
    .flatMap((card) => {
      const due = nextDue(card.directions, skill) ?? nextDue(card.directions)
      return due ? [{ card, due }] : []
    })
    .toSorted((a, b) => a.due.getTime() - b.due.getTime())
    .map(({ card, due }) => {
      const heading = dayHeading(due, now)
      const isFirst = heading !== previous
      previous = heading
      return { card, heading: isFirst ? heading : null }
    })
}
