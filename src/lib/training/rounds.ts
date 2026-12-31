// What all trainings share that ask a fixed set of items, such as tones, sounds or kinds of numbers.
import {
  levelOf,
  pickWeighted,
  shuffle,
  WEIGHTS,
  type Certainty,
} from './certainty'
import {
  NO_CHOICES,
  parseChoices,
  without,
  type TrainingGroup,
  type WithAnswers,
} from './choices'

/** How well an item is known, or that it is not asked. */
export type Level = Certainty | 'leftOut'

export const levelIn = (
  { answers, leftOut }: WithAnswers,
  item: string,
): Level => (leftOut.includes(item) ? 'leftOut' : levelOf(answers[item]))

export function isInGroup(
  group: TrainingGroup,
  item: string,
  training: WithAnswers,
): boolean {
  const level = levelIn(training, item)
  if (level === 'leftOut') return false
  return group === 'all' || level === (group === 'missed' ? 'unsure' : group)
}

/** How many items each group has. */
export function countGroups(
  items: Iterable<string>,
  training: WithAnswers,
): Record<TrainingGroup, number> {
  const all = [...items]
  const count = (group: TrainingGroup) =>
    all.filter((item) => isInGroup(group, item, training)).length
  return {
    all: count('all'),
    missed: count('missed'),
    learning: count('learning'),
    new: count('new'),
  }
}

/** How many items are on each level; together all of them. */
export function summarize(
  items: Iterable<string>,
  training: WithAnswers,
): Record<Level, number> {
  const counts = { certain: 0, learning: 0, unsure: 0, new: 0, leftOut: 0 }
  for (const item of items) counts[levelIn(training, item)] += 1
  return counts
}

const BEGINNER_ANSWERS = 10

/** Whether the screens still explain themselves. */
export const isBeginner = ({ answers }: WithAnswers): boolean =>
  Object.values(answers).flat().length < BEGINNER_ANSWERS

const isAnswers = (saved: unknown): saved is boolean[] =>
  Array.isArray(saved) && saved.every((one) => typeof one === 'boolean')

/** Whatever was stored, the result is usable. */
export function parseItems(
  stored: string | null,
  items: ReadonlySet<string>,
): WithAnswers {
  try {
    const saved = JSON.parse(stored ?? 'null')
    const choices = parseChoices(saved)
    return {
      ...choices,
      soon: choices.soon.filter((item) => items.has(item)),
      leftOut: choices.leftOut.filter((item) => items.has(item)),
      answers: Object.fromEntries(
        Object.entries(saved?.answers ?? {}).filter(
          (entry): entry is [string, boolean[]] =>
            items.has(entry[0]) && isAnswers(entry[1]),
        ),
      ),
    }
  } catch {
    return { answers: {}, ...NO_CHOICES }
  }
}

export const addAnswer = <T extends WithAnswers>(
  training: T,
  item: string,
  isRight: boolean,
  kept: number,
): T => ({
  ...training,
  soon: without(training.soon, item),
  answers: {
    ...training.answers,
    [item]: [...(training.answers[item] ?? []), isRight].slice(-kept),
  },
})

/**
 * The items of a round: those the user wants soon, then those of the chosen group, the uncertain
 * ones more often, and others only if the group is too small.
 */
export function chooseItems(
  items: string[],
  training: WithAnswers,
  { length, perItem }: { length: number; perItem: number },
  random: () => number = Math.random,
): string[] {
  const { answers, group, soon } = training
  const uses = new Map<string, number>()
  const chosen: string[] = []
  const add = (item: string) => {
    chosen.push(item)
    uses.set(item, (uses.get(item) ?? 0) + 1)
  }
  const take = (from: string[], most: number) => {
    while (chosen.length < length) {
      const left = from.filter((item) => (uses.get(item) ?? 0) < most)
      if (!left.length) return
      const weightOf = (item: string) =>
        // a second time should be rarer than something else
        WEIGHTS[levelOf(answers[item])] / 4 ** (uses.get(item) ?? 0)
      add(pickWeighted(left, weightOf, random))
    }
  }
  for (const item of soon)
    if (items.includes(item) && chosen.length < length) add(item)
  const allowed = items.filter((item) => isInGroup('all', item, training))
  take(
    allowed.filter((item) => isInGroup(group, item, training)),
    perItem,
  )
  take(allowed, perItem)
  // only if nearly all are left out
  take(allowed, length)
  return shuffle(chosen, random)
}
