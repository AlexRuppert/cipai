import { shuffle } from '../training/certainty'

/** The last round of a day with a point: whether all answers about it were right. */
interface DayResult {
  /** On the clock of the user: 2026-12-27. */
  day: string
  isRight: boolean
}

/** By the id of the point, the latest day at the end. */
export type GrammarResults = Readonly<Record<string, DayResult[]>>

const KEPT_DAYS = 5
/** On so many different days in a row, before the app offers to mark a point as known. */
const GOOD_DAYS = 2

const isResult = (value: unknown): value is DayResult =>
  typeof value === 'object' &&
  value !== null &&
  'day' in value &&
  typeof value.day === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(value.day) &&
  'isRight' in value &&
  typeof value.isRight === 'boolean'

/** Whatever was stored, the result is usable. */
export function parseResults(saved: unknown): GrammarResults {
  if (typeof saved !== 'object' || saved === null) return {}
  return Object.fromEntries(
    Object.entries(saved).flatMap(([id, days]) => {
      const usable = Array.isArray(days) ? days.filter(isResult) : []
      return usable.length ? [[id, usable]] : []
    }),
  )
}

/** Another round on the same day replaces the one before. */
export const addResult = (
  results: GrammarResults,
  id: string,
  { day, isRight }: DayResult,
): GrammarResults => ({
  ...results,
  [id]: [
    ...(results[id] ?? []).filter((result) => result.day !== day),
    { day, isRight },
  ].slice(-KEPT_DAYS),
})

/**
 * After a question was taken out of a round: the days from before it, with the result of what
 * is left. Null if that is nothing, or not answered yet.
 */
export const replaceResult = (
  results: GrammarResults,
  id: string,
  before: DayResult[] | undefined,
  { day, isRight }: { day: string; isRight: boolean | null },
): GrammarResults => {
  const { [id]: _, ...others } = results
  const restored = before?.length ? { ...others, [id]: before } : others
  return isRight === null ? restored : addResult(restored, id, { day, isRight })
}

/** Whether all answers about a point were right, or null until all its questions are answered. */
export function resultInRound<T extends { id: string }>(
  id: string,
  round: readonly T[],
  answers: ReadonlyMap<T, boolean>,
): boolean | null {
  const own = round.filter((question) => question.id === id)
  return own.length && own.every((question) => answers.has(question))
    ? own.every((question) => answers.get(question))
    : null
}

export const withoutResults = (
  results: GrammarResults,
  ids: string[],
): GrammarResults =>
  Object.fromEntries(
    Object.entries(results).filter(([id]) => !ids.includes(id)),
  )

/** Whether to offer that the point is known. Only the user decides it. */
export function seemsKnown(results: GrammarResults, id: string): boolean {
  const last = (results[id] ?? []).slice(-GOOD_DAYS)
  return last.length === GOOD_DAYS && last.every(({ isRight }) => isRight)
}

/** What the next round asks first: points missed last, then new ones, then the longest ago. */
export function sortForPractice(
  ids: string[],
  results: GrammarResults,
  random: () => number = Math.random,
): string[] {
  const orderOf = (id: string) => {
    const last = results[id]?.at(-1)
    if (!last) return '1'
    return last.isRight ? `2 ${last.day}` : '0'
  }
  return shuffle(ids, random).toSorted((a, b) =>
    orderOf(a).localeCompare(orderOf(b)),
  )
}

/** Adds what a backup knows about points of which this device knows nothing. */
export const mergeResults = (
  own: GrammarResults,
  saved: GrammarResults,
): GrammarResults => ({ ...saved, ...own })
