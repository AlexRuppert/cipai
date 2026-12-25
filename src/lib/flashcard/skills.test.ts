import { CardDirectionEnum, type FsrsState } from '@/server/db/schema'
import { addDays } from 'date-fns'
import { describe, expect, test } from 'bun:test'
import { skillOf, type Skill } from './directions'
import { changeSkills, listSkills, skillsTurnedOn, toggleSkill } from './skills'

const now = new Date(2026, 11, 24, 12)
const added = addDays(now, -3)
const ALL: Skill[] = ['Read', 'Speak', 'Listen']

type Reviewed = { state: FsrsState; lastReview: Date; due: Date }

const card = (
  skills: Skill[],
  reviewed: Partial<Record<Skill, Reviewed>> = {},
  due = added,
) =>
  CardDirectionEnum.map((direction) => ({
    direction,
    isActive: skills.includes(skillOf(direction)),
    reps: 0,
    state: 'new' as FsrsState,
    lastReview: null as Date | null,
    due,
    ...(reviewed[skillOf(direction)] && {
      ...reviewed[skillOf(direction)],
      reps: 2,
    }),
  }))
type Card = ReturnType<typeof card>

const change = (rows: Card, skills: Skill[]) => {
  const changed = changeSkills(rows, skills, now)
  return rows.map(
    (row) => changed.find((c) => c.direction === row.direction) ?? row,
  )
}
const dueOf = (rows: Card, skill: Skill) =>
  rows.find(({ direction }) => skillOf(direction) === skill)!.due

test('skills are turned on and off in display order, down to none', () => {
  expect(toggleSkill(ALL, 'Read')).toEqual(['Speak', 'Listen'])
  expect(toggleSkill(['Listen'], 'Read')).toEqual(['Read', 'Listen'])
  expect(toggleSkill(['Read'], 'Read')).toEqual([])
  expect(toggleSkill([], 'Speak')).toEqual(['Speak'])
})

test('skills are listed as in a sentence', () => {
  expect(listSkills(ALL)).toBe('Read, Speak and Listen')
  expect(listSkills(['Read', 'Listen'])).toBe('Read and Listen')
  expect(listSkills(['Speak'])).toBe('Speak')
})

describe('changeSkills', () => {
  test('changes only the flag of what was reviewed, in both directions', () => {
    const learned = {
      state: 'reviewing' as const,
      lastReview: addDays(now, -20),
      due: addDays(now, -2),
    }
    const before = card(ALL, { Read: learned, Speak: learned, Listen: learned })
    const off = change(before, ['Read', 'Listen'])
    expect(skillsTurnedOn(off)).toEqual(['Read', 'Listen'])
    expect(change(off, ALL)).toEqual(before)
    expect(change(change(before, []), ALL)).toEqual(before)
    expect(changeSkills(before, ALL, now)).toEqual([])
  })

  test('starts a word never reviewed with what is left, at once', () => {
    const after = change(card(ALL), ['Speak', 'Listen'])
    expect(dueOf(after, 'Speak')).toEqual(added)
    // left over from an answer that was undone
    const stale = change(card(ALL, {}, addDays(now, 1)), ['Speak'])
    expect(dueOf(stale, 'Speak')).toEqual(now)
  })

  test('waits a day after Read showed the answers, learned or not', () => {
    const lastReview = addDays(now, -0.01)
    for (const state of ['learning', 'reviewing'] as const) {
      const read = { state, lastReview, due: now }
      const off = change(card(['Read'], { Read: read }), ['Speak'])
      expect(dueOf(off, 'Speak')).toEqual(addDays(lastReview, 1))
    }
    const learning = { state: 'learning' as const, lastReview, due: now }
    const withoutRead = change(card(ALL, { Read: learning }), ['Speak'])
    expect(dueOf(withoutRead, 'Speak')).toEqual(addDays(lastReview, 1))
    expect(dueOf(withoutRead, 'Read')).toEqual(now)
  })

  test('does not start what stays locked', () => {
    const after = change(card(['Read']), ALL)
    expect(dueOf(after, 'Speak')).toEqual(added)
    expect(skillsTurnedOn(after)).toEqual(ALL)
  })
})
