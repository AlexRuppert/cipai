import { expect, test } from 'bun:test'
import { rowToReach } from './list-keys'

const rows = [0, 1, 2, 3].map((i) => ({ top: i * 100, bottom: i * 100 + 100 }))
const view = { top: 150, bottom: 380 }

test('arrows go from row to row and stop at the ends', () => {
  expect(rowToReach(rows, view, 2, 1)).toBe(3)
  expect(rowToReach(rows, view, 2, -1)).toBe(1)
  expect(rowToReach(rows, view, 3, 1)).toBeUndefined()
})

test('without a current row on the screen, it is the first whole one there', () => {
  expect(rowToReach(rows, view, -1, 1)).toBe(2)
  expect(rowToReach(rows, view, 0, 1)).toBe(2)
  expect(rowToReach(rows, { top: 110, bottom: 190 }, -1, 1)).toBe(1)
  expect(rowToReach([], view, -1, 1)).toBeUndefined()
})
