export type Certainty = 'new' | 'learning' | 'unsure' | 'certain'

const JUDGED_ANSWERS = 5

/** From the last five answers, so that it changes soon in both directions. */
export function certaintyOf(answers: boolean[] = []): Certainty {
  const last = answers.slice(-JUDGED_ANSWERS)
  const wrong = last.filter((isRight) => !isRight).length
  if (!last.length) return 'new'
  if (wrong >= 2) return 'unsure'
  const isCertain =
    last.length >= JUDGED_ANSWERS - 1 + wrong && last.at(-1) === true
  return isCertain ? 'certain' : 'learning'
}

/** For the user, who sees a wrong last answer as missed: it counts as unsure too. */
export const levelOf = (answers: boolean[] = []): Certainty =>
  answers.at(-1) === false ? 'unsure' : certaintyOf(answers)

/** How often a question comes compared to others. A certain one still comes at times. */
export const WEIGHTS: Record<Certainty, number> = {
  unsure: 6,
  learning: 3,
  new: 2,
  certain: 0.5,
}

export function pickWeighted<T>(
  items: T[],
  weightOf: (item: T) => number,
  random: () => number,
): T {
  let point = random() * items.reduce((sum, item) => sum + weightOf(item), 0)
  return items.find((item) => (point -= weightOf(item)) < 0) ?? items.at(-1)!
}

export function shuffle<T>(items: T[], random: () => number = Math.random) {
  return items
    .map((item) => ({ item, order: random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ item }) => item)
}

/** All items in random order, one by one: faster than `shuffle` if only a few are used. */
export function* drawAll<T>(items: T[], random: () => number = Math.random) {
  const left = [...items]
  while (left.length) {
    const index = Math.floor(random() * left.length)
    const item = left[index]!
    // the last one takes its place, so that nothing else has to move
    left[index] = left.at(-1)!
    left.pop()
    yield item
  }
}
