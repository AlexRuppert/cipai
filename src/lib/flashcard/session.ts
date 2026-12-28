import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import type { Try } from './introduction'
import type { ReviewItem, SelectedRatings } from './review'

type Card = FlashcardDto.Output.Get

/**
 * One screen of a session. `look` introduces a word the user has never reviewed, and each
 * `try` asks something small about it. Neither is rated, because a word never seen before
 * cannot be remembered.
 */
export interface SessionStep {
  id: number
  kind: 'look' | 'try' | 'recall'
  item: ReviewItem
  /** What is still tried before the first rating; a `try` asks the first of them. */
  tries?: Try[]
  /** The step whose Again asks for this one, while that answer is still being saved. */
  waitsFor?: number
  /** Asked again after Again; the user may skip it. */
  isRepeat?: boolean
  /** Only in practice: how often the answer was right so far. */
  timesRight?: number
}

/** Never changed in place, so that an older one can be returned to. */
export interface Session {
  /** The current step and those after it. */
  steps: SessionStep[]
  /** What was done, in order. A first look and a try have no ratings. */
  done: {
    step: SessionStep
    ratings: SelectedRatings
    /** The card with this answer, once it is saved. */
    saved?: Card
  }[]
  /** How many steps are planned. Beyond that, repetitions replace prompts not shown yet. */
  maxSteps?: number
  /** Well-known words were added, which is offered once. */
  isExtended?: boolean
}

/** How many other steps come before a word is asked again. */
const STEPS_BETWEEN = 5
/** A new word comes back sooner at first; the distance grows with each try. */
const MIN_STEPS_BETWEEN = 2

let lastId = 0
export const createStep = (
  kind: SessionStep['kind'],
  item: ReviewItem,
): SessionStep => ({ id: ++lastId, kind, item })

/** Behind a few others, or at the end if fewer are left. */
export const insertLater = (
  steps: SessionStep[],
  step: SessionStep,
  between = STEPS_BETWEEN,
) => steps.toSpliced(between, 0, step)

export function createSession(
  items: ReviewItem[],
  maxSteps?: number,
  /** What to try with a new word before it is rated. */
  triesFor: (item: ReviewItem) => Try[] = () => [],
): Session {
  const introduced = new Set<number>()
  const steps = items.map((item) => {
    const { id } = item.flashcard
    if (!item.isNewWord || introduced.has(id)) return createStep('recall', item)
    introduced.add(id)
    return { ...createStep('look', item), tries: triesFor(item) }
  })
  return { steps, done: [], maxSteps }
}

/** Goes on with words that are not due. Without a limit, a repetition replaces none of them. */
export const addWellKnown = (
  session: Session,
  items: ReviewItem[],
): Session => ({
  ...session,
  steps: [...session.steps, ...createSession(items).steps],
  maxSteps: undefined,
  isExtended: true,
})

/** Counts the tries and the recall that follow each first look. */
export const countSteps = (steps: SessionStep[]) =>
  steps.reduce(
    (sum, { kind, tries = [] }) =>
      sum + tries.length + (kind === 'look' ? 2 : 1),
    0,
  )

const stepsBefore = (tries: Try[]) =>
  Math.max(MIN_STEPS_BETWEEN, STEPS_BETWEEN - tries.length)

/** The next try of a new word, or its first recall. */
const afterTries = ({ item }: SessionStep, tries: Try[]): SessionStep =>
  tries.length
    ? { ...createStep('try', item), tries }
    : createStep('recall', item)

/** A word the user already knows is asked at once, otherwise it is tried a little later. */
export function afterLook(session: Session, isKnown: boolean): Session {
  const [step, ...rest] = session.steps
  const tries = isKnown ? [] : (step.tries ?? [])
  return {
    ...session,
    steps: insertLater(
      rest,
      { ...afterTries(step, tries), timesRight: step.timesRight },
      isKnown ? 0 : stepsBefore(tries),
    ),
    done: [...session.done, { step, ratings: {} }],
  }
}

/** What went wrong is tried again until it is right. */
export function afterTry(session: Session, isRight: boolean): Session {
  const [step, ...rest] = session.steps
  const { tries = [] } = step
  const left = tries.slice(1)
  return {
    ...session,
    steps: isRight
      ? insertLater(rest, afterTries(step, left), stepsBefore(left))
      : addRepeat(session, rest, afterTries(step, tries), MIN_STEPS_BETWEEN),
    done: [...session.done, { step, ratings: {} }],
  }
}

/**
 * Adds a repetition. If the session is full, the last prompt not shown yet makes room and
 * waits for the next session. It stays if nothing else would come in between, so only
 * forgotten words can make a session longer than planned.
 */
function addRepeat(
  { done, maxSteps = Infinity }: Session,
  rest: SessionStep[],
  repeat: SessionStep,
  between = STEPS_BETWEEN,
): SessionStep[] {
  // the current step is done, and the repetition is one more
  if (done.length + 1 + countSteps([...rest, repeat]) <= maxSteps)
    return insertLater(rest, repeat, between)
  const shown = new Set(done.map(({ step }) => step.item.flashcard.id))
  const last = rest.findLastIndex(
    ({ isRepeat, item }) =>
      // a new word that was introduced must also be asked
      !isRepeat && !(item.isNewWord && shown.has(item.flashcard.id)),
  )
  return insertLater(last > 0 ? rest.toSpliced(last, 1) : rest, repeat, between)
}

/** Leaves a repetition for another session; its schedule brings it back. */
export const afterSkip = (session: Session): Session => ({
  ...session,
  steps: session.steps.slice(1),
})

/** Drops everything left of the current word, which is no longer reviewed. */
export function afterExclude(session: Session): Session {
  const { id } = session.steps[0].item.flashcard
  return {
    ...session,
    steps: session.steps.filter(({ item }) => item.flashcard.id !== id),
  }
}

/**
 * Moves on before the answer is saved; `afterSave` or `afterFailedSave` must follow.
 * Answers rated Again are asked again in the same session until they are right or skipped,
 * of new and older words.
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
  const repeat: SessionStep = {
    ...createStep('recall', { ...step.item, directions: missed }),
    waitsFor: step.id,
    isRepeat: true,
  }
  return {
    ...session,
    steps: missed.length ? addRepeat(session, rest, repeat) : rest,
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
    ...session,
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
    ...session,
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
