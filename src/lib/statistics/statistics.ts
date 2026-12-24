import type { CardDirection, FsrsRating, FsrsState } from '@/server/db/schema'
import {
  inPractice,
  SKILL_NAMES,
  skillOf,
  type Skill,
} from '../flashcard/directions'
import { levelOf, type CardOutline } from '../flashcard/filter'
import { knowledgeLevel, LEVEL_NAMES, nextDue } from '../flashcard/knowledge'
import {
  indexOfDay,
  shiftDay,
  type Calendar,
  type Day,
  type DayStart,
} from './days'

/** One saved answer. Lists of them are in the order of direction and time. */
export interface Answer {
  cardId: number
  directionId: number
  direction: CardDirection
  rating: FsrsRating
  /** How far the answer was learned before. */
  state: FsrsState
  /** ISO text, as stored: comparing it is much faster than creating 100,000 dates. */
  reviewedAt: string
  elapsedDays: number
  /** The interval that ended with this answer. */
  scheduledDays: number
  /** Missing for older answers and after skipping time. */
  stabilityBefore: number | null
}

/** From this level on, a word counts as known: it lasts for a week or longer. */
export const KNOWN_LEVEL = 2

export const isKnownLevel = (level: number) => level >= KNOWN_LEVEL

export const isKnown = (stability: number) =>
  isKnownLevel(knowledgeLevel({ reps: 1, stability }))

export interface DayCount {
  day: Day
  /** Prompts answered, with all answers of one prompt as one review. */
  reviews: number
  words: number
}

/** What was done on each day; answers outside of the days are left out. */
export function countDays(
  answers: Pick<Answer, 'cardId' | 'direction' | 'reviewedAt'>[],
  days: DayStart[],
): DayCount[] {
  const starts = days.map(({ start }) => start.toISOString())
  const found = days.map(() => ({
    reviews: new Set<string>(),
    words: new Set<number>(),
  }))
  for (const { cardId, direction, reviewedAt } of answers) {
    const day = found[indexOfDay(starts, reviewedAt)]
    if (!day) continue
    // the answers of one prompt are saved with the same time
    day.reviews.add(`${cardId} ${skillOf(direction)} ${reviewedAt}`)
    day.words.add(cardId)
  }
  return days.map(({ day }, i) => ({
    day,
    reviews: found[i]!.reviews.size,
    words: found[i]!.words.size,
  }))
}

/**
 * Prompts that are already scheduled for each day. What is overdue counts for the first
 * day. Words never reviewed are left out: a session takes them only if there is room.
 */
export function forecast(
  cards: Pick<CardOutline, 'directions'>[],
  days: DayStart[],
  now: Date,
): { dueNow: number; days: { day: Day; reviews: number }[] } {
  const starts = days.map(({ start }) => start.getTime())
  const counts = days.map(() => 0)
  let dueNow = 0
  for (const { directions } of cards) {
    if (!directions.some(({ reps }) => reps > 0)) continue
    for (const skill of SKILL_NAMES) {
      const due = nextDue(directions, skill)
      if (!due) continue
      if (due <= now) dueNow++
      counts[Math.max(0, indexOfDay(starts, due.getTime()))]!++
    }
  }
  // the last start only marks the end
  return {
    dueNow,
    days: days.slice(0, -1).map(({ day }, i) => ({ day, reviews: counts[i]! })),
  }
}

/** How many words have each level, as the library filter counts them. */
export function countLevels(
  cards: Pick<CardOutline, 'directions'>[],
): number[] {
  const counts = LEVEL_NAMES.map(() => 0)
  for (const { directions } of cards) counts[levelOf(inPractice(directions))]!++
  return counts
}

/** Tolerates rounding, about a minute. */
const ALMOST_DAYS = 0.001

export interface Remembered {
  skill: Skill
  answers: number
  remembered: number
}

/**
 * How often an answer that had been learned was still known when it came up. Counts only
 * what was due: early answers, first ones and repeats in the same session say nothing
 * about the chosen retention.
 */
export function countRemembered(
  answers: Answer[],
  since: string,
): Remembered[] {
  const counts = new Map(
    SKILL_NAMES.map((skill) => [skill, { skill, answers: 0, remembered: 0 }]),
  )
  for (const answer of answers) {
    if (
      answer.state !== 'reviewing' ||
      answer.reviewedAt < since ||
      answer.elapsedDays + ALMOST_DAYS < answer.scheduledDays
    )
      continue
    const count = counts.get(skillOf(answer.direction))!
    count.answers++
    if (answer.rating !== 'again') count.remembered++
  }
  return [...counts.values()]
}

/** More would not be visible on a phone. */
const MAX_POINTS = 120

export interface GrowthPoint {
  day: Day
  words: number
  known: number
}

/** A direction that is turned on and was reviewed, as it is now. */
export interface ReviewedDirection {
  id: number
  cardId: number
  stability: number
  lastReview: Date | null
}

/**
 * How many of the words of today were in the library, and known, at the end of each day
 * since the first one was added. Long times are thinned out evenly, but keep today.
 */
export function growth(
  cards: Pick<CardOutline, 'id' | 'createdAt'>[],
  directions: ReviewedDirection[],
  answers: Answer[],
  { dayOf, days: listDays }: Calendar,
  today: Day,
): GrowthPoint[] {
  const added = addedAt(cards, answers)
  if (!added.length) return []
  // one more, to know when today ends
  const days = listDays(dayOf(new Date(added[0]!)), shiftDay(today, 1))
  const changes = knownChanges(directions, answers, isKnown)
  const follow = followKnownWords()
  let [words, known, change] = [0, 0, 0]

  const step = Math.ceil((days.length - 1) / MAX_POINTS)
  return days.slice(0, -1).flatMap(({ day }, i): GrowthPoint[] => {
    if ((days.length - 2 - i) % step) return []
    const end = days[i + 1]!.start.toISOString()
    while (words < added.length && added[words]! < end) words++
    for (; change < changes.length && changes[change]!.at < end; change++) {
      known += follow(changes[change]!)
    }
    return [{ day, words, known }]
  })
}

interface KnownChange {
  id: number
  cardId: number
  at: string
  isKnown: boolean
}

/**
 * Takes the changes in order and returns for each how many words more, or fewer, are known
 * with it. A word is known if all its answers reviewed so far are.
 */
export function followKnownWords() {
  const unknownOf = new Map<number, number>()
  const wasKnown = new Map<number, boolean>()
  return ({ id, cardId, isKnown }: KnownChange): number => {
    const before = unknownOf.get(cardId)
    const difference = Number(!isKnown) - Number(wasKnown.get(id) === false)
    const after = (before ?? 0) + difference
    wasKnown.set(id, isKnown)
    unknownOf.set(cardId, after)
    return Number(after === 0) - Number(before === 0)
  }
}

/** Skipping time for tests moves the reviews of a word before the day it was added. */
function addedAt(
  cards: Parameters<typeof growth>[0],
  answers: Answer[],
): string[] {
  const added = new Map(
    cards.map(({ id, createdAt }) => [id, createdAt.toISOString()]),
  )
  for (const { cardId, reviewedAt } of answers) {
    if (reviewedAt < added.get(cardId)!) added.set(cardId, reviewedAt)
  }
  return [...added.values()].toSorted()
}

/**
 * When each direction became known or was no longer. The history has the stability before
 * each answer, so the one after it comes from the next answer or from the present. Where
 * it is missing, the interval stands in: it is close to the stability, or shorter.
 */
export function knownChanges(
  directions: ReviewedDirection[],
  answers: Answer[],
  /** What counts as known. */
  reaches: (stability: number) => boolean,
): KnownChange[] {
  const changes: KnownChange[] = []
  const latest = new Map<number, boolean>()
  const add = (change: KnownChange) => {
    if (latest.get(change.id) === change.isKnown) return
    latest.set(change.id, change.isKnown)
    changes.push(change)
  }
  const current = new Set(directions.map(({ id }) => id))
  for (let i = 0; i + 1 < answers.length; i++) {
    const { directionId: id, cardId, reviewedAt } = answers[i]!
    const next = answers[i + 1]!
    if (next.directionId !== id || !current.has(id)) continue
    const stability = next.stabilityBefore ?? next.scheduledDays
    add({ id, cardId, at: reviewedAt, isKnown: reaches(stability) })
  }
  for (const { id, cardId, stability, lastReview } of directions) {
    if (!lastReview) continue
    const at = lastReview.toISOString()
    add({ id, cardId, at, isKnown: reaches(stability) })
  }
  return changes.toSorted((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
}
