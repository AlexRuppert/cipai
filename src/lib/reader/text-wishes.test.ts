import { expect, test } from 'bun:test'
import {
  DEFAULT_TEXT_WISHES,
  TEXT_LENGTHS,
  wordCounts,
  WordAmounts,
} from './text-wishes'

test('the numbers of words follow the length of the text', () => {
  const counts = (length: number) =>
    wordCounts({ ...DEFAULT_TEXT_WISHES, length })
  expect(counts(50)).toEqual({ learning: 2, newWords: 1 })
  expect(counts(150)).toEqual({ learning: 5, newWords: 2 })
  expect(counts(800)).toEqual({ learning: 18, newWords: 6 })
  // chosen before the lengths changed
  expect(counts(80)).toEqual(counts(50))
  expect(
    wordCounts({ length: 800, learning: 'none', newWords: 'none' }),
  ).toEqual({ learning: 0, newWords: 0 })
})

test('a longer text or a higher amount never has fewer words', () => {
  const rising = (numbers: number[]) =>
    expect(numbers).toEqual(numbers.toSorted((a, b) => a - b))
  for (const key of ['learning', 'newWords'] as const) {
    const count = (length: number, amount: (typeof WordAmounts)[number]) =>
      wordCounts({ length, learning: amount, newWords: amount })[key]
    for (const amount of WordAmounts)
      rising(TEXT_LENGTHS.map((length) => count(length, amount)))
    for (const length of TEXT_LENGTHS)
      rising(WordAmounts.map((amount) => count(length, amount)))
  }
})
