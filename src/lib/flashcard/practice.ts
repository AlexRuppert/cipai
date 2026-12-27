import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { inPractice, SKILLS, type Progress } from './directions'
import { nextDue } from './knowledge'
import { promptsPerSession, type ReviewItem } from './review'
import {
  createStep,
  insertLater,
  type Session,
  type SessionStep,
} from './session'

/** How often a word must be right before practice lets it go. */
const TIMES_RIGHT = 2

/** A first look and the recalls. */
const PROMPTS_PER_WORD = 1 + TIMES_RIGHT

export const wordsPerPractice = (minutes: number) =>
  Math.max(1, Math.floor(promptsPerSession(minutes) / PROMPTS_PER_WORD))

/** Whether practice may take a word: it was reviewed before, and nothing of it is due. */
export function canBePracticed(
  directions: (Progress & { due: Date })[],
  now: Date,
): boolean {
  const due = nextDue(directions)
  return (
    !!due && due > now && inPractice(directions).some(({ reps }) => reps > 0)
  )
}

/** Practices the one skill of each word that was forgotten most, or else is weakest. */
export function createPractice(
  cards: FlashcardDto.Output.PracticePage['items'],
): Session {
  const items = cards.flatMap(({ similar, ...flashcard }): ReviewItem[] => {
    const [hardest] = SKILLS.map(({ name }) => {
      const directions = inPractice(flashcard.directions, name)
      const reviewed = directions.filter(({ reps }) => reps > 0)
      return {
        skill: name,
        directions,
        forgotten: Math.max(-1, ...reviewed.map(({ lapses }) => lapses)),
        stability: Math.min(...reviewed.map(({ stability }) => stability)),
      }
    }).toSorted(
      (a, b) => b.forgotten - a.forgotten || a.stability - b.stability,
    )
    if (hardest.forgotten < 0) return []
    const { skill, directions } = hardest
    return [{ flashcard, skill, directions, isNewWord: false, similar }]
  })
  return {
    steps: items.map((item) => ({
      ...createStep('look', item),
      timesRight: 0,
    })),
    done: [],
  }
}

/** Counts for this practice only. The word comes back until it was right often enough. */
export function afterPractice(session: Session, isRight: boolean): Session {
  const [step, ...rest] = session.steps
  const timesRight = (step.timesRight ?? 0) + (isRight ? 1 : 0)
  const repeat: SessionStep = { ...createStep('recall', step.item), timesRight }
  const rating = isRight ? 'good' : 'again'
  return {
    steps: timesRight < TIMES_RIGHT ? insertLater(rest, repeat) : rest,
    done: [
      ...session.done,
      {
        step,
        ratings: Object.fromEntries(
          step.item.directions.map(({ direction }) => [direction, rating]),
        ),
      },
    ],
  }
}

/** How many steps are left if everything is right from now on. */
export const countPracticeSteps = (steps: SessionStep[]) =>
  steps.reduce(
    (sum, { kind, timesRight = 0 }) =>
      sum + (kind === 'look' ? PROMPTS_PER_WORD : TIMES_RIGHT - timesRight),
    0,
  )
