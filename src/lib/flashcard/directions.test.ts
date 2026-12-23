import {
  CardDirectionEnum,
  type CardDirection,
  type FsrsState,
} from '@/server/db/schema'
import { describe, expect, test } from 'bun:test'
import { DIRECTIONS, dueInDays, isLocked, SKILLS } from './directions'

test('every direction belongs to the one skill that shares its prompt', () => {
  const listed = SKILLS.flatMap((skill) => skill.directions)
  expect(listed.toSorted()).toEqual([...CardDirectionEnum].toSorted())
  for (const skill of SKILLS) {
    const prompts = skill.directions.map((d) => DIRECTIONS[d].prompt.name)
    expect(new Set(prompts).size).toBe(1)
  }
})

describe('isLocked', () => {
  const card = (
    meaning: FsrsState,
    pinyin: FsrsState,
    { pinyinIsActive = true, speakReps = 0 } = {},
  ) =>
    CardDirectionEnum.map((direction) => ({
      direction,
      isActive: direction !== 'hanzi_to_pinyin' || pinyinIsActive,
      reps: direction.startsWith('meaning_to') ? speakReps : 0,
      state:
        direction === 'hanzi_to_meaning'
          ? meaning
          : direction === 'hanzi_to_pinyin'
            ? pinyin
            : ('new' as const),
    }))
  const locked = (all: ReturnType<typeof card>) =>
    all.filter((d) => isLocked(d, all)).map((d) => d.direction)
  const SPEAK: CardDirection[] = ['meaning_to_hanzi', 'meaning_to_pinyin']

  test('holds Speak and Listen back until all of Read is learned', () => {
    const others = [...SPEAK, 'pinyin_to_meaning' as const]
    expect(locked(card('new', 'new'))).toEqual(others)
    expect(locked(card('reviewing', 'learning'))).toEqual(others)
    expect(locked(card('reviewing', 'relearning'))).toEqual([])
  })

  test('ignores what is turned off and keeps what was started', () => {
    expect(locked(card('reviewing', 'new', { pinyinIsActive: false }))).toEqual(
      [],
    )
    expect(locked(card('new', 'new', { speakReps: 1 }))).toEqual([
      'pinyin_to_meaning',
    ])
  })
})

describe('dueInDays', () => {
  const now = new Date('2026-12-23T12:00:00Z')

  test('counts full days', () => {
    expect(dueInDays(new Date('2026-12-26T11:00:00Z'), now)).toBe(2)
    expect(dueInDays(new Date('2026-12-26T12:00:00Z'), now)).toBe(3)
  })

  test('is negative when overdue', () => {
    expect(dueInDays(new Date('2026-12-21T12:00:00Z'), now)).toBe(-2)
  })
})
