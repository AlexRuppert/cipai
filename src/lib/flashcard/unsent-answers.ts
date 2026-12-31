import type { FlashcardDirectionsDto } from '@/server/api/fsrs/fsrs.schema'

const STORAGE_KEY = 'cipai.unsent-answers.v1'

/** How long after it was given an answer may arrive. */
export const MAX_AGE_SECONDS = 365 * 86_400

/** The words of another user are not found; that user may still sign in again. */
const KEEP_NOT_FOUND_SECONDS = 30 * 86_400

export interface UnsentAnswer {
  flashcardId: number
  ratings: FlashcardDirectionsDto.Input.Review[]
  /** When it was given, by the clock of this device. */
  at: number
}

/**
 * Two answers to the same question, of which only the later one counts. With more `reps`, the
 * word was asked again after the first one, and both count.
 */
const isReplacedBy = (old: UnsentAnswer, next: UnsentAnswer) =>
  old.flashcardId === next.flashcardId &&
  old.ratings.some((a) =>
    next.ratings.some((b) => a.direction === b.direction && a.reps === b.reps),
  )

/** The time alone does not tell apart two answers of the same millisecond. */
export const isSame = (a: UnsentAnswer, b: UnsentAnswer) =>
  a.at === b.at && isReplacedBy(a, b)

/**
 * Not affected if the clock of the device is wrong, unlike the time itself. Not rounded,
 * so that an answer given just after an undo never seems to be older.
 */
export const ageInSeconds = ({ at }: UnsentAnswer, now: number) =>
  Math.min(MAX_AGE_SECONDS, Math.max(0, (now - at) / 1000))

/**
 * Answers the server has not confirmed yet, on this device, so that none is lost when the
 * connection fails or the app is closed. Sending one twice is safe: the server refuses an
 * answer to a card that has changed since, or that was undone or reset since.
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
    /** Whether to keep an answer although the server does not find its word. */
    mayBelongToOther: (answer: UnsentAnswer) =>
      ageInSeconds(answer, Date.now()) < KEEP_NOT_FOUND_SECONDS,
    keep(answer: UnsentAnswer) {
      const others = all().filter((old) => !isReplacedBy(old, answer))
      save([...others, answer])
    },
    has: (answer: UnsentAnswer) => all().some((a) => isSame(a, answer)),
    /** Once the server has decided about it. */
    forget(answer: UnsentAnswer) {
      save(all().filter((a) => !isSame(a, answer)))
    },
    forgetCards(flashcardIds: number[]) {
      const gone = new Set(flashcardIds)
      const rest = all().filter((a) => !gone.has(a.flashcardId))
      if (rest.length < all().length) save(rest)
    },
  }
}
