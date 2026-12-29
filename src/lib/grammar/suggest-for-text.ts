import { MAX_GRAMMAR_POINTS } from '../reader/text-wishes'
import { sortForPractice, type GrammarResults } from './results'

/** Points for a text by AI, the most useful first. */
export interface PointsForText {
  ids: string[]
  /** False for a new point, which is offered if none is in learning. */
  areLearning: boolean
}

/** From so many, AI finds some that fit the story. More would cost tokens. */
export const MAX_GRAMMAR_OPTIONS = 12

/** How many points a text of this length can use without becoming a list of examples. */
export const pointsForLength = (length: number) =>
  length <= 100 ? 1 : length <= 300 ? 2 : MAX_GRAMMAR_POINTS

/** `findNext` is only asked if nothing is in learning. */
export async function pointsForText(
  learning: string[],
  results: GrammarResults,
  findNext: () => Promise<string | undefined>,
): Promise<PointsForText> {
  if (learning.length)
    return { ids: sortForPractice(learning, results), areLearning: true }
  const next = await findNext()
  return { ids: next ? [next] : [], areLearning: false }
}

/** The points of one suggestion; after the last ones, it starts again. */
export function suggestionAt(ids: string[], count: number, page: number) {
  if (ids.length <= count) return ids
  return Array.from(
    { length: count },
    (_, index) => ids[(page * count + index) % ids.length]!,
  )
}

/** Why a point is suggested. */
export function reasonFor(
  id: string,
  results: GrammarResults,
  areLearning: boolean,
): string {
  if (!areLearning) return 'Next for you'
  const last = results[id]?.at(-1)
  if (!last) return 'Not practiced yet'
  return last.isRight ? 'Practiced before' : 'Missed last time'
}
