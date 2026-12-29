import { expect, test } from 'bun:test'
import { count } from '../count'
import { byWeek, describeRemembered, longDay } from './texts'

const describe = (answers: number, remembered: number) =>
  describeRemembered({ skill: 'Read', answers, remembered }, 0.93)

test('a share is only given, and compared, with enough answers', () => {
  expect(describe(0, 0)).toEqual({
    share: null,
    text: 'No answers; it takes 20 to tell',
  })
  expect(describe(19, 0).share).toBeNull()
  // 85% of 20 can be chance, 85% of 1,000 cannot
  expect(describe(20, 17)).toEqual({
    share: 0.85,
    text: 'about as often as you chose, from 20 answers',
  })
  expect(describe(1000, 850).text).toBe(
    'less often than you chose, from 1,000 answers',
  )
  expect(describe(1000, 990).text).toStartWith('more often')
  // two standard errors of 100 answers are 5.1%, so from 87.9% to 98.1%
  const texts = [87, 88, 98, 99].map((n) => describe(100, n).text.slice(0, 5))
  expect(texts).toEqual(['less ', 'about', 'about', 'more '])
})

test('weeks start on Monday, the first may be shorter', () => {
  const day = (day: string, reviews: number) => ({ day, reviews, words: 1 })
  expect(
    byWeek([
      day('2026-12-19', 1),
      day('2026-12-20', 2),
      day('2026-12-21', 4),
      day('2026-12-27', 8),
      day('2026-12-28', 16),
    ]),
  ).toEqual([
    { day: '2026-12-19', reviews: 3 },
    { day: '2026-12-21', reviews: 12 },
    { day: '2026-12-28', reviews: 16 },
  ])
})

test('names of days and numbers', () => {
  expect(longDay('2026-12-24')).toBe('Thu, 24 Dec')
  expect([count(1, 'word'), count(2, 'word')]).toEqual(['1 word', '2 words'])
})
