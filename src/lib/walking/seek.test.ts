import { expect, it } from 'bun:test'
import { describeHeard, indexAt, shareOf } from './seek'

it('finds the item at a place of the bar, and its place again', () => {
  const at = (x: number) => indexAt(x, 20, 300, 31)
  expect([at(20), at(170), at(320)]).toEqual([0, 15, 30])
  expect([at(-50), at(900)]).toEqual([0, 30])
  expect(shareOf(15, 31)).toBe(0.5)
  expect(shareOf(0, 1)).toBe(0)
})

it('says which part of a text was heard, also after a jump', () => {
  expect(describeHeard([0, 1, 2], 3)).toBe('All 3 sentences heard')
  expect(describeHeard([6, 5, 4], 9)).toBe('Sentences 5 to 7 of 9 heard')
  expect(describeHeard([0, 1, 7], 9)).toBe('3 of 9 sentences heard')
  expect(describeHeard([3], 9)).toBe('Sentence 4 of 9 heard')
})
