import { expect, test } from 'bun:test'
import { misplaced, putInto, takeOut } from './places'

test('a tile goes into an empty place', () => {
  expect(putInto([null, null, null], 4, 1)).toEqual([null, 4, null])
  expect(putInto([4, null, null], 4, 2)).toEqual([null, null, 4])
})

test('in a full sentence, the tiles between move over', () => {
  expect(putInto([0, 1, 2, 3], 0, 2)).toEqual([1, 2, 0, 3])
  expect(putInto([0, 1, 2, 3], 3, 1)).toEqual([0, 3, 1, 2])
  expect(putInto([0, 1, 2, 3], 2, 2)).toEqual([0, 1, 2, 3])
})

test('they move toward the nearest empty place', () => {
  expect(putInto([0, 1, null, 3], 5, 0)).toEqual([5, 0, 1, 3])
  expect(putInto([null, 1, 2, 3], 5, 1)).toEqual([1, 5, 2, 3])
  // the place it came from, if another one is as near
  expect(putInto([0, 1, null], 0, 1)).toEqual([1, 0, null])
})

test('a new tile replaces one if there is no room', () => {
  expect(putInto([0, 1, 2], 5, 1)).toEqual([0, 5, 2])
})

test('a tile can be taken out', () => {
  expect(takeOut([0, 1, 2], 1)).toEqual([0, null, 2])
})

test('only the parts that must move are out of place', () => {
  const wrong = (placed: string) => misplaced([...placed], [...'abcd'])
  expect(wrong('abcd')).toEqual([false, false, false, false])
  expect(wrong('dabc')).toEqual([true, false, false, false])
  expect(wrong('bcda')).toEqual([false, false, false, true])
  expect(wrong('abxd')).toEqual([false, false, true, false])
  expect(misplaced([...'aab'], [...'aba']).filter(Boolean)).toHaveLength(1)
})
