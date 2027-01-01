import { addDays } from 'date-fns'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { shuffle } from '../training/certainty'
import { inPractice, SKILLS, type Progress } from './directions'
import type { CardFilter } from './filter'
import { questionForEach, type TryOptions } from './introduction'
import { nextDue } from './knowledge'
import { MAX_INTRODUCED, promptsPerSession, type ReviewItem } from './review'
import {
  createStep,
  insertLater,
  type Session,
  type SessionStep,
} from './session'

/** How practice asks: small questions that the app checks, or the user judges the recall. */
export const PRACTICE_STYLES = ['questions', 'judge'] as const
export type PracticeStyle = (typeof PRACTICE_STYLES)[number]
export const PRACTICE_STYLE_LABELS: Record<PracticeStyle, string> = {
  questions: 'Questions',
  judge: 'Show and judge',
}

/** How often a word must be right before practice lets it go. */
const TIMES_RIGHT = 2

/** A first look and the recalls. */
const PROMPTS_PER_WORD = 1 + TIMES_RIGHT

/** Of the questions, some are asked again. */
const QUESTIONS_PER_WORD = 1.2

export const wordsPerPractice = (minutes: number, style: PracticeStyle) =>
  style === 'questions'
    ? Math.min(
        MAX_INTRODUCED,
        Math.max(
          1,
          Math.round(promptsPerSession(minutes) / QUESTIONS_PER_WORD),
        ),
      )
    : Math.max(1, Math.floor(promptsPerSession(minutes) / PROMPTS_PER_WORD))

/**
 * A word that is due soon waits for its review, which would be too easy after practice.
 * Those often forgotten or marked as hard have short intervals, so that hardly any would be left.
 */
export const daysBeforeDue = ({ oftenForgotten, hard }: CardFilter) =>
  oftenForgotten || hard ? 0 : 3

/** Whether practice may take a word: it was reviewed before, and nothing of it is due within the days. */
export function canBePracticed(
  directions: (Progress & { due: Date })[],
  now: Date,
  days = 0,
): boolean {
  const due = nextDue(directions)
  return (
    !!due &&
    due > addDays(now, days) &&
    inPractice(directions).some(({ reps }) => reps > 0)
  )
}

/** How many times the words of a round the choice is made from. */
const POOL = 3

/** From how many words a round is drawn. Those seen in earlier rounds are left out. */
export const poolSize = (words: number, seen: number) => seen + POOL * words

/**
 * Draws the words of a round from the first ones that were not seen yet. As practice saves
 * nothing, taking the first ones would bring the same words every time.
 */
export const drawWords = <T extends { id: number }>(
  cards: T[],
  seen: ReadonlySet<number>,
  words: number,
  random?: () => number,
): T[] =>
  shuffle(
    cards.filter(({ id }) => !seen.has(id)).slice(0, POOL * words),
    random,
  ).slice(0, words)

/** One small question about each word. Words that nothing can be asked about are left out. */
export function createQuestionPractice(
  items: ReviewItem[],
  options?: TryOptions,
): Session {
  return {
    steps: questionForEach(items, options).map(({ item, question }) => ({
      ...createStep('try', item),
      tries: [question],
    })),
    done: [],
  }
}

/** For the questions, which are not about a single skill. */
export const toPracticeItem = (
  flashcard: FlashcardDto.Output.Get,
): ReviewItem => ({
  flashcard,
  skill: 'Read',
  directions: inPractice(flashcard.directions),
  isNewWord: false,
})

/** A wrong question comes back until it is right. */
export function afterQuestion(session: Session, isRight: boolean): Session {
  const [step, ...rest] = session.steps
  const repeat = { ...createStep('try', step.item), tries: step.tries }
  return {
    steps: isRight ? rest : insertLater(rest, repeat),
    done: [...session.done, { step, ratings: rateAll(step, isRight) }],
  }
}

/** Only for the end of this practice. */
function rateAll({ item }: SessionStep, isRight: boolean) {
  const rating = isRight ? 'good' : 'again'
  return Object.fromEntries(
    item.directions.map(({ direction }) => [direction, rating] as const),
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
  return {
    steps: timesRight < TIMES_RIGHT ? insertLater(rest, repeat) : rest,
    done: [...session.done, { step, ratings: rateAll(step, isRight) }],
  }
}

/** How many steps are left if everything is right from now on. */
export const countPracticeSteps = (steps: SessionStep[]) =>
  steps.reduce(
    (sum, { kind, timesRight = 0 }) =>
      sum +
      (kind === 'try'
        ? 1
        : kind === 'look'
          ? PROMPTS_PER_WORD
          : TIMES_RIGHT - timesRight),
    0,
  )
