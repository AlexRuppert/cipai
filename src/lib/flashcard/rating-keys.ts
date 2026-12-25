import type { CardDirection } from '@/server/db/schema'
import type { ReviewRating, SelectedRatings } from './review'

/** In the order of the keys 1 to 3. */
export const RATINGS: ReviewRating[] = ['again', 'good', 'easy']

export type RatingKeyAction =
  | { type: 'reveal' }
  | { type: 'rate'; direction: CardDirection; rating: ReviewRating }
  | { type: 'mark'; direction: CardDirection }
  | { type: 'confirm' }

/** The first answer without a rating, or the last one. */
export const nextToRate = (
  directions: CardDirection[],
  selected: SelectedRatings,
): CardDirection | undefined =>
  directions.find((direction) => !selected[direction]) ?? directions.at(-1)

/** What a key does while a card is rated; null if nothing. */
export function ratingKeyAction(
  key: string | null,
  state: {
    isRevealed: boolean
    directions: CardDirection[]
    /** The answer that the number keys rate. */
    marked: CardDirection | undefined
  },
): RatingKeyAction | null {
  const { isRevealed, directions, marked } = state
  if (!isRevealed) return key === ' ' ? { type: 'reveal' } : null
  if (key === ' ' || key === 'Enter') return { type: 'confirm' }
  if (!marked) return null
  const rating = RATINGS[Number(key) - 1]
  if (rating) return { type: 'rate', direction: marked, rating }
  const step = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0
  const next = step && directions[directions.indexOf(marked) + step]
  return next ? { type: 'mark', direction: next } : null
}

/** Where each rating is in its ring of the dial, in degrees from the bottom. */
export const RATING_ANGLES = {
  again: [0, 28],
  // the normal answer and the easiest to hit; Easy is meant to be rare
  good: [28, 65],
  easy: [65, 90],
} as const satisfies Record<ReviewRating, readonly [number, number]>
