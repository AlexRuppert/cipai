import { expect, test } from 'bun:test'
import {
  pointsForLength,
  pointsForText,
  reasonFor,
  suggestionAt,
} from './suggest-for-text'

const results = {
  right: [{ day: '2026-12-20', isRight: true }],
  older: [{ day: '2026-12-10', isRight: true }],
  missed: [{ day: '2026-12-21', isRight: false }],
}
const never = () => Promise.reject(new Error('not needed'))

test('points in learning come first where practice helps most', async () => {
  expect(
    await pointsForText(['right', 'new', 'older', 'missed'], results, never),
  ).toEqual({ ids: ['missed', 'new', 'older', 'right'], areLearning: true })
})

test('without points in learning it is the next new one', async () => {
  expect(await pointsForText([], results, async () => 'ba')).toEqual({
    ids: ['ba'],
    areLearning: false,
  })
  expect(await pointsForText([], results, async () => undefined)).toEqual({
    ids: [],
    areLearning: false,
  })
})

test('a longer text gets more points', () => {
  expect([50, 100, 150, 300, 500, 800].map(pointsForLength)).toEqual([
    1, 1, 2, 2, 3, 3,
  ])
})

test('others follow and start again, never the same twice at once', () => {
  const ids = ['a', 'b', 'c']
  expect([0, 1, 2, 3].map((page) => suggestionAt(ids, 2, page))).toEqual([
    ['a', 'b'],
    ['c', 'a'],
    ['b', 'c'],
    ['a', 'b'],
  ])
  expect(suggestionAt(ids, 3, 5)).toEqual(ids)
  expect(suggestionAt(['a'], 2, 1)).toEqual(['a'])
})

test('says why a point is suggested', () => {
  expect(
    ['missed', 'new', 'right'].map((id) => reasonFor(id, results, true)),
  ).toEqual(['Missed last time', 'Not practiced yet', 'Practiced before'])
  expect(reasonFor('new', results, false)).toBe('Next for you')
})
