import { expect, test } from 'bun:test'
import { growBamboo } from './bamboo'
import { createCalendar } from './days'
import {
  countDaysLearned,
  findMilestones,
  sharedCharacter,
  type MilestoneKind,
} from './progress'
import {
  describeMilestone,
  bestReachedSince,
  describeWeek,
} from './progress-texts'
import type { Answer } from './statistics'

const MEANING = { direction: 'hanzi_to_meaning' } as const
const PINYIN = { direction: 'hanzi_to_pinyin' } as const

const answer = (
  cardId: number,
  reviewedAt: string,
  stabilityBefore: number,
  { direction }: { direction: Answer['direction'] } = MEANING,
): Answer => ({
  cardId,
  directionId: cardId * 10 + (direction === 'hanzi_to_meaning' ? 0 : 1),
  direction,
  rating: 'good',
  state: 'reviewing',
  reviewedAt: `${reviewedAt}.000Z`,
  elapsedDays: 5,
  scheduledDays: 5,
  stabilityBefore,
})
const now = (cardId: number, at: string, stability: number, second = 0) => ({
  id: cardId * 10 + second,
  cardId,
  stability,
  lastReview: new Date(`${at}Z`),
})

test('a milestone stays when the word is forgotten later', () => {
  const [words, characters, strong] = findMilestones(
    [
      { id: 1, charText: '学习' },
      { id: 2, charText: '学生, OK' },
    ],
    [now(1, '2026-03-05T10:00', 2), now(2, '2026-03-06T10:00', 150)],
    [
      answer(1, '2026-03-01T10:00:00', 0),
      answer(1, '2026-03-05T10:00:00', 9),
      answer(2, '2026-03-06T10:00:00', 0),
    ],
  )
  // never two at the same time, but three characters
  expect(words).toEqual({
    kind: 'words',
    best: 1,
    reached: { count: 1, at: new Date('2026-03-01T10:00Z') },
    next: 10,
  })
  expect(characters).toEqual({
    kind: 'characters',
    best: 3,
    reached: null,
    next: 10,
  })
  expect(strong!.reached).toEqual({
    count: 1,
    at: new Date('2026-03-06T10:00Z'),
  })
})

test('answers of one prompt count together', () => {
  const at = '2026-03-01T10:00:00'
  const [words] = findMilestones(
    [{ id: 1, charText: '猫' }],
    [now(1, at, 20), now(1, at, 2, 1)],
    [answer(1, at, 0), answer(1, at, 0, PINYIN)],
  )
  expect(words).toMatchObject({ best: 0, reached: null, next: 1 })
})

test('days learned count once, and the week starts on Monday', () => {
  const calendar = createCalendar('Europe/Berlin')
  const days = countDaysLearned(
    [
      '2025-01-01T10:00',
      '2026-03-22T22:30', // Sunday
      '2026-03-22T23:30', // Monday in Berlin
      '2026-03-23T10:00',
      '2026-03-25T10:00',
    ].map((at) => ({ reviewedAt: `${at}:00.000Z` })),
    calendar,
    new Date('2026-03-25T12:00Z'),
  )
  expect(days).toEqual({ thisWeek: 2, ever: 4 })
  expect(countDaysLearned([], calendar, new Date())).toEqual({
    thisWeek: 0,
    ever: 0,
  })
})

test('characters that several words share take turns', () => {
  const words = ['学习', '学生', '大学', '大人', '大家', '谢谢'].map(
    (charText, id) => ({ id, charText }),
  )
  const shared = [
    sharedCharacter(words, '2026-03-22'),
    sharedCharacter(words, '2026-03-23'),
  ]
  expect(shared.map((s) => s!.char).toSorted()).toEqual(['大', '学'])
  expect(shared.find((s) => s!.char === '学')).toEqual({
    char: '学',
    words: ['学习', '学生', '大学'],
    count: 3,
  })
  expect(sharedCharacter(words.slice(4), '2026-03-22')).toBeNull()
})

test('the bamboo starts with one word and adds stalks', () => {
  expect(growBamboo(0)).toEqual([])
  expect(growBamboo(1)).toEqual([1])
  expect(growBamboo(50)).toEqual([10])
  expect(growBamboo(63)).toEqual([10, 3])
  expect(growBamboo(100_000)).toHaveLength(60)
})

test('the texts never name what is missing', () => {
  expect([0, 1, 3, 5].map((n) => describeWeek(n, 3))).toEqual([
    'A new week: 3 days, whenever they suit you',
    '1 of 3 days this week',
    'Your 3 days for this week are done',
    'Your 3 days for this week are done',
  ])
  expect(describeWeek(1, 1)).toBe('Your day for this week is done')
  expect(describeWeek(4, 1)).toBe('Your day for this week is done')
  expect(describeWeek(1, 0)).toBe('1 day this week')
  expect(describeMilestone('strong', 1)).toBe('Your first word at Strong')
})

test('tells the best milestone of this session', () => {
  const at = new Date('2026-03-06T10:00Z')
  const milestone = (kind: MilestoneKind, count: number, day: string) => ({
    kind,
    best: count,
    reached: { count, at: new Date(day) },
    next: null,
  })
  const strong = milestone('strong', 10, '2026-03-05')
  const words = milestone('words', 50, '2026-03-06T10:00Z')
  const characters = milestone('characters', 100, '2026-03-06T10:01Z')
  expect(bestReachedSince([characters, words, strong], at)).toBe(
    '50 words you know',
  )
  expect(bestReachedSince([strong], at)).toBeNull()
})
