import { expect, test } from 'bun:test'
import {
  countHidden,
  hasAll,
  shareOf,
  toggleAll,
  toggleSelected,
} from './selection'

test('a selection survives another search, and says what is not shown', () => {
  const first = toggleSelected(new Set(), 1)
  const both = toggleAll(first, [2, 3])
  expect([...both]).toEqual([1, 2, 3])
  expect([...first]).toEqual([1])
  expect(countHidden(both, [2, 3])).toBe(1)
  expect(hasAll(both, [2, 3])).toBe(true)
  // only what is shown is turned off again
  expect([...toggleAll(both, [2, 3])]).toEqual([1])
  expect([...toggleSelected(both, 1)]).toEqual([2, 3])
})

test('nothing shown is never all', () => {
  expect(hasAll(new Set([1]), [])).toBe(false)
  expect([...toggleAll(new Set([1]), [])]).toEqual([1])
})

test('a tag belongs to all, some or none of the words', () => {
  expect([0, 1, 3].map((words) => shareOf(words, 3))).toEqual([
    'none',
    'some',
    'all',
  ])
})
