import type { FlashcardDirectionsDto } from '@/server/api/fsrs/fsrs.schema'

const STORAGE_KEY = 'cipai.unsent-answers.v1'

/** The server accepts no more. */
const MAX_AGE_SECONDS = 30 * 86_400

export interface UnsentAnswer {
  flashcardId: number
  ratings: FlashcardDirectionsDto.Input.Review[]
  /** When it was given, by the clock of this device. */
  at: number
}

const isSame = (a: UnsentAnswer, b: UnsentAnswer) =>
  a.flashcardId === b.flashcardId && a.at === b.at

/** Two answers to the same question, of which only the later one counts. */
const isReplacedBy = (old: UnsentAnswer, next: UnsentAnswer) =>
  old.flashcardId === next.flashcardId &&
  old.ratings.some((a) => next.ratings.some((b) => a.direction === b.direction))

/** Not affected if the clock of the device is wrong, unlike the time itself. */
export const ageInSeconds = ({ at }: UnsentAnswer, now: number) =>
  Math.min(MAX_AGE_SECONDS, Math.max(0, Math.round((now - at) / 1000)))

/**
 * Answers the server has not confirmed yet, on this device, so that none is lost when the
 * connection fails or the app is closed. Sending one twice is safe: the server refuses an
 * answer to a card that has changed since.
 */
export function createUnsentAnswers(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
) {
  function all(): UnsentAnswer[] {
    try {
      const saved: unknown = JSON.parse(storage().getItem(STORAGE_KEY) ?? '[]')
      return Array.isArray(saved) ? saved : []
    } catch (error) {
      console.warn('Unsent answers could not be read', error)
      return []
    }
  }

  function save(answers: UnsentAnswer[]) {
    try {
      storage().setItem(STORAGE_KEY, JSON.stringify(answers))
    } catch (error) {
      console.warn('Unsent answers could not be kept', error)
    }
  }

  return {
    all,
    keep(answer: UnsentAnswer) {
      const others = all().filter((old) => !isReplacedBy(old, answer))
      save([...others, answer])
    },
    has: (answer: UnsentAnswer) => all().some((a) => isSame(a, answer)),
    /** Once the server has decided about it. */
    forget(answer: UnsentAnswer) {
      save(all().filter((a) => !isSame(a, answer)))
    },
    forgetCard(flashcardId: number) {
      const rest = all().filter((a) => a.flashcardId !== flashcardId)
      if (rest.length < all().length) save(rest)
    },
  }
}
