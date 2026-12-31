import { reviveTimes } from '@/lib/times'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import type { FlashcardDirectionsDto } from '@/server/api/fsrs/fsrs.schema'
import { addDays } from 'date-fns'
import { isOutdated } from './outdated'

const STORAGE_KEY = 'cipai.offline-cards.v1'

type Card = FlashcardDto.Output.Get
type Ratings = FlashcardDirectionsDto.Input.Review[]

/** What a session needs, as the server sent it. */
export interface DueCards {
  items: Card[]
  introductions: FlashcardDto.Output.Introductions
  /** The server's time. */
  now: Date
  lastAnswer: Date | null
}

/**
 * The card as it will be about after an answer that waits for the connection. The server decides
 * later; until then this is enough to ask the word again, and not to ask it twice.
 */
export function advance(card: Card, ratings: Ratings, now: Date): Card {
  return {
    ...card,
    directions: card.directions.map((direction) => {
      const answer = ratings.find((r) => r.direction === direction.direction)
      if (!answer) return direction
      const isAgain = answer.rating === 'again'
      const days = direction.intervals?.[answer.rating] ?? (isAgain ? 0 : 1)
      return {
        ...direction,
        reps: answer.reps + 1,
        state: direction.state === 'new' ? 'learning' : direction.state,
        due: addDays(now, days),
        // only the server knows it, which compares it unless it is missing
        lastReview: undefined as unknown as null,
        intervals: undefined,
      }
    }),
  }
}

/** The next due cards on this device, for a session without a connection. */
export function createOfflineCards(
  storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
) {
  let kept: (DueCards & { loadedAt: number }) | null | undefined

  function read() {
    if (kept !== undefined) return kept
    try {
      kept = JSON.parse(storage().getItem(STORAGE_KEY) ?? 'null', reviveTimes)
    } catch (error) {
      console.warn('The cards for later could not be read', error)
      kept = null
    }
    return kept!
  }

  function save(cards: typeof kept) {
    kept = cards
    try {
      if (cards) storage().setItem(STORAGE_KEY, JSON.stringify(cards))
      else storage().removeItem(STORAGE_KEY)
    } catch (error) {
      console.warn('The cards for later could not be kept', error)
    }
  }

  function change(id: number, update: (card: Card) => Card[]) {
    const cards = read()
    if (!cards?.items.some((card) => card.id === id)) return
    const items = cards.items.flatMap((card) =>
      card.id === id ? update(card) : card,
    )
    save({ ...cards, items })
  }

  /** The server's time, by how much the clock of the device went on. */
  const serverTime = ({ now, loadedAt }: { now: Date; loadedAt: number }) =>
    new Date(now.getTime() + Math.max(0, Date.now() - loadedAt))

  return {
    keep: (cards: DueCards) => save({ ...cards, loadedAt: Date.now() }),
    /** Null if none were loaded. */
    get(): DueCards | null {
      const cards = read()
      return cards && { ...cards, now: serverTime(cards) }
    },
    /** Whether loading them again is not worth it yet. */
    isFresh() {
      const cards = read()
      return !!cards && !isOutdated(new Date(cards.loadedAt))
    },
    /** An answer that waits for the connection. */
    answer: (id: number, ratings: Ratings) =>
      change(id, (card) => [advance(card, ratings, serverTime(read()!))]),
    /** After the server saved an answer. The intervals were for the one before. */
    update: (card: Card) => change(card.id, () => [card]),
    /** A card that is not as this device knows it. */
    forget: (id: number) => change(id, () => []),
    clear: () => save(null),
  }
}
