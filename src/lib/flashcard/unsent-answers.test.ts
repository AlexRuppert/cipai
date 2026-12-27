import { expect, spyOn, test } from 'bun:test'
import {
  ageInSeconds,
  createUnsentAnswers,
  MAX_AGE_SECONDS,
  type UnsentAnswer,
} from './unsent-answers'

const answer = (
  flashcardId: number,
  at: number,
  direction: UnsentAnswer['ratings'][0]['direction'] = 'hanzi_to_meaning',
): UnsentAnswer => ({
  flashcardId,
  at,
  ratings: [{ direction, rating: 'good', reps: 0 }],
})

function create(text: string | null = null) {
  let saved = text
  return createUnsentAnswers(() => ({
    getItem: () => saved,
    setItem: (_, value) => (saved = value),
  }))
}

test('a later answer to the same question replaces the earlier one', () => {
  const unsent = create()
  const other = answer(1, 1, 'meaning_to_hanzi')
  unsent.keep(answer(1, 1))
  unsent.keep(other)
  unsent.keep(answer(1, 2))
  expect(unsent.all()).toEqual([other, answer(1, 2)])
  unsent.forget(answer(1, 1)) // confirmed late
  expect(unsent.has(answer(1, 2))).toBe(true)
  unsent.forgetCards([1])
  expect(unsent.all()).toEqual([])
})

test('broken or full storage does not stop a review', () => {
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  expect(create('{').all()).toEqual([])
  expect(create('{}').all()).toEqual([])
  const full = createUnsentAnswers(() => {
    throw new Error('full')
  })
  expect(() => full.keep(answer(1, 1))).not.toThrow()
  warn.mockRestore()
})

test('the age is never negative or more than the server accepts', () => {
  expect(ageInSeconds(answer(1, 0), 90_000)).toBe(90)
  expect(ageInSeconds(answer(1, 90_000), 0)).toBe(0)
  expect(ageInSeconds(answer(1, 0), 1e13)).toBe(MAX_AGE_SECONDS)
})
