import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import type { ReviewItem } from './review'

/**
 * One screen of a session. `look` introduces a word the user has never reviewed; it is
 * not rated, because a word never seen before cannot be remembered.
 */
export interface SessionStep {
  kind: 'look' | 'recall'
  item: ReviewItem
}

/** How many other steps come before a word is asked again. */
const STEPS_BETWEEN = 5

export function createSteps(items: ReviewItem[]): SessionStep[] {
  const introduced = new Set<number>()
  return items.map((item) => {
    const { id } = item.flashcard
    if (!item.isNewWord || introduced.has(id)) return { kind: 'recall', item }
    introduced.add(id)
    return { kind: 'look', item }
  })
}

/** Counts the recall that follows each first look. */
export const countSteps = (steps: SessionStep[]) =>
  steps.reduce((sum, { kind }) => sum + (kind === 'look' ? 2 : 1), 0)

const insertLater = (rest: SessionStep[], item: ReviewItem): SessionStep[] =>
  rest.toSpliced(STEPS_BETWEEN, 0, { kind: 'recall', item })

/** A word the user already knows is asked at once, otherwise a little later. */
export function afterLook(
  [current, ...rest]: SessionStep[],
  isKnown: boolean,
): SessionStep[] {
  return isKnown
    ? [{ kind: 'recall', item: current.item }, ...rest]
    : insertLater(rest, current.item)
}

/**
 * Answers rated Again are asked once more in the same session, of new and older words.
 * All others wait until their schedule says so.
 */
export function afterRating(
  [current, ...rest]: SessionStep[],
  ratings: { direction: string; rating: string }[],
  updated: FlashcardDto.Output.Get | null,
): SessionStep[] {
  const directions = (updated?.directions ?? []).filter((d) =>
    ratings.some((r) => r.direction === d.direction && r.rating === 'again'),
  )
  if (!updated || !directions.length) return rest
  return insertLater(rest, { ...current.item, flashcard: updated, directions })
}
