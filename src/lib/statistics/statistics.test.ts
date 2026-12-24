import type { FsrsState } from '@/server/db/schema'
import { expect, test } from 'bun:test'
import { createCalendar } from './days'
import {
  countDays,
  countLevels,
  countRemembered,
  forecast,
  growth,
  type Answer,
} from './statistics'

const calendar = createCalendar('Europe/Berlin')

const answer = (reviewedAt: string, rest: Partial<Answer> = {}): Answer => ({
  cardId: 1,
  directionId: 1,
  direction: 'hanzi_to_meaning',
  rating: 'good',
  state: 'reviewing',
  reviewedAt: `${reviewedAt}:00.000Z`,
  elapsedDays: 5,
  scheduledDays: 5,
  stabilityBefore: null,
  ...rest,
})

const direction = (rest: {
  direction?: Answer['direction']
  state?: FsrsState
  reps?: number
  due?: string
  stability?: number
}) => ({
  direction: 'hanzi_to_meaning' as const,
  isActive: true,
  state: 'reviewing' as const,
  reps: 3,
  lapses: 0,
  stability: 10,
  difficulty: 5,
  ...rest,
  due: new Date(rest.due ?? '2026-03-28T12:00Z'),
})

test('one prompt is one review, on the day of the user', () => {
  const pinyin = { directionId: 2, direction: 'hanzi_to_pinyin' } as const
  const listen = { directionId: 3, direction: 'pinyin_to_meaning' } as const
  expect(
    countDays(
      [
        answer('2026-03-28T10:00'),
        answer('2026-03-28T10:00', pinyin),
        answer('2026-03-28T10:00', { cardId: 2 }),
        answer('2026-03-28T10:03', pinyin), // asked again
        answer('2026-03-28T22:59', listen),
        answer('2026-03-28T23:00', listen), // midnight
        answer('2026-03-29T22:00', listen), // midnight, now with summer time
        answer('2026-03-20T10:00'),
      ],
      calendar.days('2026-03-27', '2026-03-30'),
    ),
  ).toEqual([
    { day: '2026-03-27', reviews: 0, words: 0 },
    { day: '2026-03-28', reviews: 4, words: 2 },
    { day: '2026-03-29', reviews: 1, words: 1 },
    { day: '2026-03-30', reviews: 1, words: 1 },
  ])
})

test('the forecast has a prompt once, starts with what is overdue and leaves out new words', () => {
  const cards = [
    {
      directions: [
        direction({ due: '2026-03-20T12:00Z' }),
        direction({ direction: 'hanzi_to_pinyin', due: '2026-03-29T12:00Z' }),
        direction({ direction: 'pinyin_to_meaning', due: '2026-03-28T22:30Z' }),
        direction({ direction: 'meaning_to_hanzi', due: '2026-03-28T23:30Z' }),
      ],
    },
    { directions: [direction({ due: '2026-05-01T12:00Z' })] },
    { directions: [direction({ reps: 0, state: 'new' })] },
  ]
  expect(
    forecast(
      cards,
      calendar.days('2026-03-28', '2026-03-30'),
      new Date('2026-03-28T13:00Z'),
    ),
  ).toEqual({
    dueNow: 1,
    days: [
      { day: '2026-03-28', reviews: 2 },
      { day: '2026-03-29', reviews: 1 },
    ],
  })
})

test('a word counts at the level of its weakest answer', () => {
  expect(
    countLevels([
      {
        directions: [
          direction({ stability: 200 }),
          direction({ direction: 'hanzi_to_pinyin', stability: 3 }),
        ],
      },
      { directions: [direction({ reps: 0, state: 'new' })] },
      { directions: [direction({ stability: 200 })] },
    ]),
  ).toEqual([1, 1, 0, 0, 1])
})

test('only learned answers that were due show how much is remembered', () => {
  expect(
    countRemembered(
      [
        answer('2026-03-28T10:00'),
        answer('2026-03-28T10:01', { rating: 'again' }),
        answer('2026-03-28T10:02', { elapsedDays: 4 }), // early
        answer('2026-03-28T10:03', { state: 'relearning' }), // asked again
        answer('2026-03-28T10:04', { state: 'new' }),
        answer('2026-01-01T10:00', { rating: 'again' }), // long ago
        answer('2026-03-28T10:05', { direction: 'pinyin_to_meaning' }),
      ],
      '2026-03-01T00:00:00.000Z',
    ),
  ).toEqual([
    { skill: 'Read', answers: 2, remembered: 1 },
    { skill: 'Speak', answers: 0, remembered: 0 },
    { skill: 'Listen', answers: 1, remembered: 1 },
  ])
})

test('the library grows, and a word is known while all its reviewed answers are', () => {
  const second = { directionId: 2, direction: 'hanzi_to_pinyin' } as const
  const points = growth(
    [
      { id: 2, createdAt: new Date('2026-03-29T10:00Z') },
      { id: 1, createdAt: new Date('2026-03-26T10:00Z') },
    ],
    [
      {
        id: 1,
        cardId: 1,
        stability: 3,
        lastReview: new Date('2026-03-30T10:00Z'),
      },
      {
        id: 2,
        cardId: 1,
        stability: 30,
        lastReview: new Date('2026-03-29T10:00Z'),
      },
    ],
    [
      answer('2026-03-27T10:00'),
      answer('2026-03-30T10:00', { stabilityBefore: 9 }),
      answer('2026-03-28T10:00', second),
      // without the copy, the interval stands in
      answer('2026-03-29T10:00', { ...second, scheduledDays: 1 }),
    ],
    calendar,
    '2026-03-30',
  )
  expect(points.map(({ words, known }) => [words, known])).toEqual([
    [1, 0],
    [1, 1],
    [1, 0], // the second answer was new and shaky
    [2, 1],
    [2, 0], // the first one was forgotten
  ])
  expect(growth([], [], [], calendar, '2026-03-30')).toEqual([])
})

test('years of growth are thinned out but end today', () => {
  const card = { id: 1, createdAt: new Date('2023-01-01T10:00Z') }
  const points = growth([card], [], [], calendar, '2026-03-30')
  expect(points.length).toBeLessThanOrEqual(120)
  expect(points.at(-1)).toEqual({ day: '2026-03-30', words: 1, known: 0 })
})
