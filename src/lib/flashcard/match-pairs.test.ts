import { expect, test } from 'bun:test'
import { EMPTY_MATCHING, matchable, tapPair } from './match-pairs'
import type { ReviewItem } from './review'

const item = (id: number, ...definitions: string[]) =>
  ({ flashcard: { id, phrase: { definitions } } }) as unknown as ReviewItem

test('leaves out words whose meaning would fit another one', () => {
  const items = [
    item(1, 'to look'),
    item(2, 'look; view'),
    item(3),
    item(4, 'cat'),
  ]
  expect(matchable(items).map(({ flashcard }) => flashcard.id)).toEqual([1, 4])
})

test('finds a pair from either side', () => {
  const one = tapPair(tapPair(EMPTY_MATCHING, 'word', 1), 'meaning', 1)
  expect(one).toEqual({ chosen: {}, found: [1], missed: null })
  const two = tapPair(tapPair(one, 'meaning', 2), 'word', 2)
  expect(two.found).toEqual([1, 2])
  expect(tapPair(two, 'word', 1)).toBe(two)
})

test('a wrong pair can be tried again, and a choice changed or taken back', () => {
  const missed = tapPair(tapPair(EMPTY_MATCHING, 'word', 1), 'meaning', 2)
  expect(missed).toEqual({
    chosen: {},
    found: [],
    missed: { word: 1, meaning: 2 },
  })
  const changed = tapPair(tapPair(missed, 'word', 1), 'word', 3)
  expect(changed).toEqual({ chosen: { word: 3 }, found: [], missed: null })
  expect(tapPair(changed, 'word', 3).chosen).toEqual({})
})
