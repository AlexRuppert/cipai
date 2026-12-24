import { expect, test } from 'bun:test'
import type { CardDirection } from '@/server/db/schema'
import { nextToRate, ratingKeyAction } from './rating-keys'

const directions: CardDirection[] = ['hanzi_to_meaning', 'hanzi_to_pinyin']
const [meaning, pinyin] = directions
const revealed = { isRevealed: true, directions, marked: meaning }

test('Space shows the answer and then confirms, but never rates', () => {
  expect(ratingKeyAction(' ', { ...revealed, isRevealed: false })).toEqual({
    type: 'reveal',
  })
  expect(ratingKeyAction(' ', revealed)).toEqual({ type: 'confirm' })
  expect(ratingKeyAction('Enter', revealed)).toEqual({ type: 'confirm' })
})

test('nothing can be rated before the answer is shown', () => {
  for (const key of ['1', '2', '3', 'Enter', 'ArrowRight'])
    expect(ratingKeyAction(key, { ...revealed, isRevealed: false })).toBeNull()
})

test('1 to 3 rate the marked answer', () => {
  const rate = (key: string, marked = meaning) =>
    ratingKeyAction(key, { ...revealed, marked })
  expect(rate('1')).toEqual({
    type: 'rate',
    direction: meaning,
    rating: 'again',
  })
  expect(rate('2', pinyin)).toEqual({
    type: 'rate',
    direction: pinyin,
    rating: 'good',
  })
  expect(rate('3')).toMatchObject({ rating: 'easy' })
  expect(rate('0')).toBeNull()
  expect(rate('4')).toBeNull()
})

test('arrows mark the other answer and stop at the ends', () => {
  expect(ratingKeyAction('ArrowRight', revealed)).toEqual({
    type: 'mark',
    direction: pinyin,
  })
  expect(ratingKeyAction('ArrowLeft', revealed)).toBeNull()
  expect(
    ratingKeyAction('ArrowRight', { ...revealed, marked: pinyin }),
  ).toBeNull()
})

test('the next answer to rate is the first without a rating', () => {
  expect(nextToRate(directions, {})).toBe(meaning)
  expect(nextToRate(directions, { [meaning]: 'good' })).toBe(pinyin)
  expect(nextToRate(directions, { [pinyin]: 'good' })).toBe(meaning)
  expect(nextToRate(directions, { [meaning]: 'good', [pinyin]: 'easy' })).toBe(
    pinyin,
  )
})
