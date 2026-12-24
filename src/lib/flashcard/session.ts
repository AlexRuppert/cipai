import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import type { ReviewItem, SelectedRatings } from './review'

type Card = FlashcardDto.Output.Get

/**
 * One screen of a session. `look` introduces a word the user has never reviewed; it is
 * not rated, because a word never seen before cannot be remembered.
 */
export interface SessionStep {
  id: number
  kind: 'look' | 'recall'
  item: ReviewItem
  /** The step whose Again asks for this one, while that answer is still being saved. */
  waitsFor?: number
  /** Only in practice: how often the answer was right so far. */
  timesRight?: number
}

/** Never changed in place, so that an older one can be returned to. */
export interface Session {
  /** The current step and those after it. */
  steps: SessionStep[]
  /** What was done, in order. A first look has no ratings. */
  done: {
    step: SessionStep
    ratings: SelectedRatings
    /** The card with this answer, once it is saved. */
    saved?: Card
  }[]
}

/** How many other steps come before a word is asked again. */
const STEPS_BETWEEN = 5

let lastId = 0
export const createStep = (
  kind: SessionStep['kind'],
  item: ReviewItem,
): SessionStep => ({ id: ++lastId, kind, item })

/** Behind a few others, or at the end if fewer are left. */
export const insertLater = (steps: SessionStep[], step: SessionStep) =>
  steps.toSpliced(STEPS_BETWEEN, 0, step)

export function createSession(items: ReviewItem[]): Session {
  const introduced = new Set<number>()
  const steps = items.map((item) => {
    const { id } = item.flashcard
    if (!item.isNewWord || introduced.has(id)) return createStep('recall', item)
    introduced.add(id)
    return createStep('look', item)
  })
  return { steps, done: [] }
}

/** Counts the recall that follows each first look. */
export const countSteps = (steps: SessionStep[]) =>
  steps.reduce((sum, { kind }) => sum + (kind === 'look' ? 2 : 1), 0)

/** A word the user already knows is asked at once, otherwise a little later. */
export function afterLook(session: Session, isKnown: boolean): Session {
  const [step, ...rest] = session.steps
  return {
    steps: rest.toSpliced(isKnown ? 0 : STEPS_BETWEEN, 0, {
      ...createStep('recall', step.item),
      timesRight: step.timesRight,
    }),
    done: [...session.done, { step, ratings: {} }],
  }
}

/**
 * Moves on before the answer is saved; `afterSave` or `afterFailedSave` must follow.
 * Answers rated Again are asked once more in the same session, of new and older words.
 * All others wait until their schedule says so.
 */
export function afterRating(
  session: Session,
  ratings: SelectedRatings,
): Session {
  const [step, ...rest] = session.steps
  const missed = step.item.directions
    .filter((d) => ratings[d.direction] === 'again')
    // the old intervals no longer apply
    .map((d) => ({ ...d, intervals: undefined }))
  const repeat = {
    ...createStep('recall', { ...step.item, directions: missed }),
    waitsFor: step.id,
  }
  return {
    steps: missed.length ? insertLater(rest, repeat) : rest,
    done: [...session.done, { step, ratings }],
  }
}

/** Without a card, for example after a conflict, the answer is not asked again. */
export function afterSave(
  session: Session,
  stepId: number,
  flashcard: Card | null,
): Session {
  return {
    done: session.done.map((entry) =>
      flashcard && entry.step.id === stepId
        ? { ...entry, saved: flashcard }
        : entry,
    ),
    steps: session.steps.flatMap((step) => {
      if (step.waitsFor !== stepId) return step
      if (!flashcard) return []
      const names = new Set(step.item.directions.map((d) => d.direction))
      const directions = flashcard.directions.filter((d) =>
        names.has(d.direction),
      )
      const item = { ...step.item, flashcard, directions }
      return { ...step, item, waitsFor: undefined }
    }),
  }
}

/** Asks again right after the current step, so that nothing changes under the finger. */
export function afterFailedSave(session: Session, step: SessionStep): Session {
  const [current, ...rest] = session.steps.filter((s) => s.waitsFor !== step.id)
  return {
    steps: current ? [current, step, ...rest] : [step],
    done: session.done.filter((entry) => entry.step.id !== step.id),
  }
}

/** The words that were rated, and those of them that were forgotten at least once. */
export function summarize({ done }: Session): {
  reviewed: number
  forgotten: Card[]
} {
  const reviewed = new Set<number>()
  const forgotten = new Map<number, Card>()
  for (const { step, ratings } of done) {
    const { flashcard } = step.item
    const values = Object.values(ratings)
    if (values.length) reviewed.add(flashcard.id)
    if (values.includes('again')) forgotten.set(flashcard.id, flashcard)
  }
  return { reviewed: reviewed.size, forgotten: [...forgotten.values()] }
}
