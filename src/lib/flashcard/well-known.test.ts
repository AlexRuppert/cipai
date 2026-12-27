import { expect, test } from 'bun:test'
import { CardDirectionEnum } from '@/server/db/schema'
import type { CardOutline } from './filter'
import { chooseWellKnown } from './well-known'

const NOW = new Date('2026-12-27T12:00:00Z')
const inDays = (days: number) => new Date(NOW.getTime() + days * 86_400_000)

type Direction = CardOutline['directions'][number]

/** A strong word, last seen so many days ago, with changes by the start of a direction. */
const card = (
  id: number,
  daysAgo: number,
  changes: Record<string, Partial<Direction>> = {},
) =>
  ({
    id,
    directions: CardDirectionEnum.map((direction) => ({
      direction,
      isActive: true,
      reps: 5,
      lapses: 0,
      state: 'reviewing',
      stability: 200,
      due: inDays(30),
      lastReview: inDays(-daysAgo),
      ...Object.entries(changes).find(([start]) =>
        direction.startsWith(start),
      )?.[1],
    })),
  }) as CardOutline

const choose = (cards: CardOutline[], random = () => 0) =>
  chooseWellKnown(cards, NOW, undefined, random)

test('takes only words that are known well, not due and not seen lately', () => {
  const off = { isActive: false }
  const cards = [
    card(1, 40),
    card(2, 40, { pinyin: { due: inDays(-1) } }),
    card(3, 40, { pinyin: { lastReview: inDays(-0.5) } }),
    card(4, 40, { pinyin: { stability: 20 } }),
    card(5, 40, { hanzi: off, meaning: off, pinyin: off }),
  ]
  expect(choose(cards).map(({ id }) => id)).toEqual([1])
  expect(choose([])).toEqual([])
})

test('takes three different words, more likely those not seen for long', () => {
  const cards = [1, 2, 3, 4, 5].map((id) => card(id, id * 10))
  expect(new Set(choose(cards).map(({ id }) => id)).size).toBe(3)

  // evenly spread numbers instead of chance
  const times = new Map<number, number>()
  const steps = 1500
  for (let i = 0; i < steps; i++) {
    const [first] = choose(cards, () => (i + 0.5) / steps)
    times.set(first!.id, (times.get(first!.id) ?? 0) + 1)
  }
  expect(times.get(1)).toBe(200)
  expect(times.get(3)).toBe(300)
  expect(times.get(5)).toBe(400)
})

test('asks the skill that was not reviewed for the longest time', () => {
  const skillOf = (word: CardOutline) => choose([word])[0]?.skill
  expect(skillOf(card(1, 10, { meaning: { lastReview: inDays(-20) } }))).toBe(
    'Speak',
  )
  const isOff = { lastReview: inDays(-20), isActive: false }
  expect(skillOf(card(1, 10, { meaning: isOff }))).toBe('Read')
  expect(chooseWellKnown([card(1, 10)], NOW, 'Listen')[0]?.skill).toBe('Listen')
})
