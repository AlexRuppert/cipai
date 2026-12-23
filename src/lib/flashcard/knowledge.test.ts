import { CardDirectionEnum } from '@/server/db/schema'
import { describe, expect, test } from 'bun:test'
import { dueLabel, groupByDay, knowledgeLevel, nextDue } from './knowledge'

// local times, because days are those of the user
const now = new Date(2026, 11, 23, 12)
const at = (day: number, hour: number) => new Date(2026, 11, day, hour)

const card = (readDue: Date, otherDue = at(30, 12), isLearned = true) => ({
  directions: CardDirectionEnum.map((direction) => ({
    direction,
    isActive: true,
    reps: isLearned ? 1 : 0,
    state: isLearned ? ('reviewing' as const) : ('new' as const),
    due: direction.startsWith('hanzi') ? readDue : otherDue,
  })),
})

test('each Good given on time adds a level', () => {
  expect(knowledgeLevel({ reps: 0, stability: 0 })).toBe(0)
  // stability after one to four times Good
  const levels = [5, 26, 92, 293].map((stability) =>
    knowledgeLevel({ reps: 1, stability }),
  )
  expect(levels).toEqual([1, 2, 3, 4])
})

test('locked directions do not count as the next review', () => {
  const locked = card(at(24, 12), at(20, 12), false)
  expect(nextDue(locked.directions)).toEqual(at(24, 12))
  const learned = card(at(24, 12), at(20, 12))
  expect(nextDue(learned.directions)).toEqual(at(20, 12))
})

test('due dates count calendar days', () => {
  expect(dueLabel(at(23, 11), now)).toBe('Due')
  expect(dueLabel(at(23, 13), now)).toBe('Today')
  expect(dueLabel(at(24, 1), now)).toBe('Tomorrow')
  expect(dueLabel(at(28, 1), now)).toBe('in 5 days')
})

describe('groupByDay', () => {
  test('sorts and puts one heading before each day', () => {
    const cards = [at(25, 9), at(20, 9), at(23, 18), at(25, 8), at(21, 9)].map(
      (due) => card(due),
    )
    const groups = groupByDay(cards, now)
    expect(groups.map((group) => group.heading)).toEqual([
      'Due now',
      null,
      'Later today',
      'Friday, 25 December',
      null,
    ])
    expect(groups.map((group) => cards.indexOf(group.card))).toEqual([
      1, 4, 2, 3, 0,
    ])
  })
})
