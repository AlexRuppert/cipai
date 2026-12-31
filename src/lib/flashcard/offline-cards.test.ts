import { expect, spyOn, test } from 'bun:test'
import { addDays, addMinutes } from 'date-fns'
import { advance, createOfflineCards, type DueCards } from './offline-cards'

type Card = DueCards['items'][number]

const NOW = new Date('2026-12-30T10:00:00.000Z')
const card = (id: number): Card =>
  ({
    id,
    phrase: { charText: '猫' },
    directions: [
      {
        direction: 'hanzi_to_meaning',
        reps: 3,
        state: 'review',
        due: NOW,
        lastReview: addDays(NOW, -4),
        intervals: { again: 0, good: 6, easy: 12 },
      },
      { direction: 'hanzi_to_pinyin', reps: 0, state: 'new', due: NOW },
    ],
  }) as unknown as Card
const due = (...items: Card[]): DueCards => ({
  items,
  introductions: [],
  now: NOW,
  lastAnswer: null,
})
const good = [
  { direction: 'hanzi_to_meaning' as const, rating: 'good' as const, reps: 3 },
]

function create(text: string | null = null) {
  let saved = text
  const storage = {
    getItem: () => saved,
    setItem: (_: string, value: string) => (saved = value),
    removeItem: () => (saved = null),
  }
  return { cards: createOfflineCards(() => storage), read: () => saved }
}

test('an answer that waits changes only what was rated', () => {
  const after = advance(card(1), good, NOW)
  expect(after.directions[0]).toMatchObject({
    reps: 4,
    due: addDays(NOW, 6),
    // so that the server does not compare it with a time that only it knows
    lastReview: undefined,
    intervals: undefined,
  })
  expect(after.directions[1]).toEqual(card(1).directions[1]!)

  const again = [{ ...good[0]!, rating: 'again' as const, reps: 4 }]
  expect(advance(after, again, NOW).directions[0]).toMatchObject({
    reps: 5,
    due: NOW,
  })
})

test('cards stay on the device with their times', () => {
  const { cards, read } = create()
  expect(cards.get()).toBeNull()
  cards.keep(due(card(1), card(2), card(3)))
  cards.answer(1, good)
  cards.forget(2)
  cards.update({ ...card(3), note: 'new' })
  // unknown cards change nothing
  cards.answer(9, good)

  const { cards: opened } = create(read())
  const { items } = opened.get()!
  expect(items.map(({ id }) => id)).toEqual([1, 3])
  const [first] = items[0]!.directions
  expect(first).toMatchObject({ reps: 4 })
  expect(first!.due.getTime()).toBeGreaterThan(NOW.getTime())
  expect(items[1]!.note).toBe('new')
  opened.clear()
  expect(opened.get()).toBeNull()
})

test("the server's time goes on with the clock of the device", () => {
  const { cards } = create()
  cards.keep(due(card(1)))
  expect(cards.isFresh()).toBe(true)
  const later = addMinutes(new Date(), 40)
  const clock = spyOn(Date, 'now').mockReturnValue(later.getTime())
  const elapsed = cards.get()!.now.getTime() - NOW.getTime()
  clock.mockRestore()
  expect(Math.round(elapsed / 60_000)).toBe(40)
})

test('broken or full storage does not stop a review', () => {
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  expect(create('{').cards.get()).toBeNull()
  const full = createOfflineCards(() => {
    throw new Error('full')
  })
  expect(() => full.keep(due(card(1)))).not.toThrow()
  warn.mockRestore()
})
