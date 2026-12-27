import type { CatalogueEntry, Chapter } from './grammar'

/** What the user says about a point. Without one it is new: the user has not chosen it yet. */
export const GrammarStates = ['learning', 'known'] as const
export type GrammarState = (typeof GrammarStates)[number]

/** By the id of the point. */
export type StateOfPoints = Readonly<Record<string, GrammarState>>

/** Null makes the point new again. */
export interface StateChange {
  id: string
  state: GrammarState | null
}

export function withChanges(
  states: StateOfPoints,
  changes: StateChange[],
): StateOfPoints {
  const result = { ...states }
  for (const { id, state } of changes) {
    if (state) result[id] = state
    else delete result[id]
  }
  return result
}

/** What brings back the states from before the changes. */
export const undoOf = (
  states: StateOfPoints,
  changes: StateChange[],
): StateChange[] => changes.map(({ id }) => ({ id, state: states[id] ?? null }))

const allPoints = (chapters: Chapter[]) =>
  chapters.flatMap(({ points }) => points)

/** For "I know HSK 3", which includes the levels below. Points already known are left out. */
export const knowUpTo = (
  level: number,
  chapters: Chapter[],
  states: StateOfPoints,
): StateChange[] =>
  allPoints(chapters)
    .filter((entry) => entry.level <= level && states[entry.id] !== 'known')
    .map(({ id }) => ({ id, state: 'known' }))

/** The easiest new point whose words the user has. */
export const suggestPoint = (
  chapters: Chapter[],
  states: StateOfPoints,
  hasWords: (id: string) => boolean,
): CatalogueEntry | undefined =>
  allPoints(chapters)
    .toSorted((a, b) => a.level - b.level)
    .find(({ id }) => !states[id] && hasWords(id))

/** How many of these points are new, in learning and known. */
export function countStates(points: CatalogueEntry[], states: StateOfPoints) {
  const counts = { new: 0, learning: 0, known: 0 }
  for (const { id } of points) counts[states[id] ?? 'new']++
  return counts
}
