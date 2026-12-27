import { expect, test } from 'bun:test'
import type { CatalogueEntry, Chapter } from './grammar'
import {
  countStates,
  knowUpTo,
  suggestPoint,
  undoOf,
  withChanges,
} from './states'

const entry = (id: string, level: number): CatalogueEntry => ({
  id,
  level,
  title: id,
  pattern: '',
  words: [],
})
const chapters: Chapter[] = [
  { title: 'One', points: [entry('hard', 3), entry('easy', 1)] },
  { title: 'Two', points: [entry('middle', 2), entry('easy too', 1)] },
]

test('knowing a level includes those below, also points that are being learned', () => {
  const states = { easy: 'known', middle: 'learning' } as const
  const changes = knowUpTo(2, chapters, states)
  expect(changes.map(({ id }) => id)).toEqual(['middle', 'easy too'])
  const after = withChanges(states, changes)
  expect(after).toEqual({
    easy: 'known',
    middle: 'known',
    'easy too': 'known',
  })
  expect(withChanges(after, undoOf(states, changes))).toEqual(states)
})

test('suggests the easiest new point whose words are there', () => {
  const suggest = (states: object, missing: string[] = []) =>
    suggestPoint(chapters, { ...states }, (id) => !missing.includes(id))?.id
  expect(suggest({})).toBe('easy')
  expect(suggest({ easy: 'learning' })).toBe('easy too')
  expect(suggest({ easy: 'known' }, ['easy too'])).toBe('middle')
  expect(suggest({}, ['easy', 'easy too', 'middle', 'hard'])).toBeUndefined()
})

test('counts the states of a chapter', () => {
  const { points } = chapters[0]!
  const states = { easy: 'known', middle: 'learning' } as const
  expect(countStates(points, states)).toEqual({ new: 1, learning: 0, known: 1 })
})
