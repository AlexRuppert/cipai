import { shareMeaning } from '../dictionary/synonyms'
import { meaningOf } from './introduction'
import type { ReviewItem } from './review'

/** The words that can be matched with their meanings, none of which would fit two words. */
export function matchable(items: ReviewItem[]): ReviewItem[] {
  const chosen: ReviewItem[] = []
  const definitionsOf = ({ flashcard }: ReviewItem) =>
    flashcard.phrase?.definitions ?? []
  for (const item of items) {
    const definitions = definitionsOf(item)
    if (
      meaningOf({ definitions }) &&
      !chosen.some((other) => shareMeaning(definitionsOf(other), definitions))
    )
      chosen.push(item)
  }
  return chosen
}

export type Side = 'word' | 'meaning'

/** Never changed in place. The numbers are ids of flashcards. */
export interface Matching {
  chosen: Partial<Record<Side, number>>
  found: number[]
  /** The last pair, if it was wrong. */
  missed: Record<Side, number> | null
}

export const EMPTY_MATCHING: Matching = { chosen: {}, found: [], missed: null }

/** Chooses one of a side. The second of a pair answers, and a second tap takes the first back. */
export function tapPair(state: Matching, side: Side, id: number): Matching {
  if (state.found.includes(id)) return state
  const { [side]: before, ...other } = state.chosen
  if (before === id) return { ...state, chosen: other, missed: null }
  const { word, meaning } = { ...other, [side]: id } as Matching['chosen']
  if (word === undefined || meaning === undefined)
    return { ...state, chosen: { [side]: id }, missed: null }
  return word === meaning
    ? { chosen: {}, found: [...state.found, id], missed: null }
    : { ...state, chosen: {}, missed: { word, meaning } }
}
