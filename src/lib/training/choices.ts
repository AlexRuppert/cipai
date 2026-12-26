import { levelOf } from './certainty'

export const TRAINING_GROUPS = ['all', 'missed', 'learning', 'new'] as const
export type TrainingGroup = (typeof TRAINING_GROUPS)[number]

/** Why something is in a round. */
export type Reason = 'chosen' | 'missed' | 'new' | 'learning' | 'refresh'

/** How the user influences what a training asks, such as characters or tones. */
export interface Choices {
  /** Which ones the rounds come from. */
  group: TrainingGroup
  /** Those that the user wants in the next round. */
  soon: string[]
  /** Those that the user does not want to be asked. */
  leftOut: string[]
}

export const NO_CHOICES: Choices = { group: 'all', soon: [], leftOut: [] }

export const onlyStrings = (saved: unknown): string[] =>
  Array.isArray(saved) ? saved.filter((item) => typeof item === 'string') : []

/** Whatever was stored, the result is usable. */
export const parseChoices = (
  saved: Partial<Record<keyof Choices, unknown>> | null,
): Choices => ({
  group: TRAINING_GROUPS.find((group) => group === saved?.group) ?? 'all',
  soon: onlyStrings(saved?.soon),
  leftOut: onlyStrings(saved?.leftOut),
})

export const without = (items: string[], item: string) =>
  items.filter((other) => other !== item)

const toggled = (items: string[], item: string) =>
  items.includes(item) ? without(items, item) : [...items, item]

export const toggleSoon = <T extends Choices>(
  training: T,
  item: string,
): T => ({
  ...training,
  soon: toggled(training.soon, item),
  leftOut: without(training.leftOut, item),
})

export const toggleLeftOut = <T extends Choices>(
  training: T,
  item: string,
): T => ({
  ...training,
  soon: without(training.soon, item),
  leftOut: toggled(training.leftOut, item),
})

export type WithAnswers = Choices & { answers: Record<string, boolean[]> }

/** Adds what a backup knows about items of which this device knows nothing. */
export function mergeTraining<T extends WithAnswers>(own: T, saved: T): T {
  const isNew = (item: string) =>
    !Object.hasOwn(own.answers, item) &&
    !own.soon.includes(item) &&
    !own.leftOut.includes(item)
  const answers = Object.entries(saved.answers).filter(([item]) => isNew(item))
  return {
    ...own,
    answers: { ...Object.fromEntries(answers), ...own.answers },
    soon: [...own.soon, ...saved.soon.filter(isNew)],
    leftOut: [...own.leftOut, ...saved.leftOut.filter(isNew)],
  }
}

/** Ask before the round, because the answers change it. */
export function reasonOf(
  item: string,
  { answers, soon }: Choices & { answers: Record<string, boolean[]> },
  isLearned: boolean,
): Reason {
  if (soon.includes(item)) return 'chosen'
  const level = levelOf(answers[item])
  if (level === 'unsure') return 'missed'
  if (level === 'new') return 'new'
  return isLearned ? 'refresh' : 'learning'
}
