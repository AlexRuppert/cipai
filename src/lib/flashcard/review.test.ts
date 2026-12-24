import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { CardDirectionEnum, type CardDirection } from '@/server/db/schema'
import { describe, expect, test } from 'bun:test'
import {
  buildRatings,
  buildSession,
  buildUndo,
  formatInterval,
  promptsPerSession,
} from './review'

const NOW = new Date('2026-12-23T12:00:00Z')
const inDays = (days: number) => new Date(NOW.getTime() + days * 86_400_000)

const LAST_REVIEW = inDays(-3)

/** A card whose directions are due in 30 days unless stated otherwise. */
function card(
  id: number,
  dueInDays: Partial<Record<CardDirection, number>>,
  inactive: CardDirection[] = [],
) {
  return {
    id,
    directions: CardDirectionEnum.map((direction) => ({
      direction,
      due: inDays(dueInDays[direction] ?? 30),
      isActive: !inactive.includes(direction),
      reps: 2,
      lastReview: LAST_REVIEW,
      state: 'reviewing',
    })),
  } as FlashcardDto.Output.Get
}

const summary = (cards: FlashcardDto.Output.Get[], dueInDays = 0, now = NOW) =>
  buildSession(cards, now, dueInDays).items.map(
    (item) => `${item.flashcard.id} ${item.skill}`,
  )

describe('buildSession', () => {
  test('asks the prompt that is due, with all answers that share it', () => {
    const { items } = buildSession([card(1, { meaning_to_pinyin: -1 })], NOW)
    expect(items.map((item) => item.skill)).toEqual(['Speak'])
    expect(items[0].directions.map((d) => d.direction)).toEqual([
      'meaning_to_hanzi',
      'meaning_to_pinyin',
    ])
  })

  test('leaves out what is due later or turned off', () => {
    const cards = [
      card(1, { hanzi_to_meaning: 1, pinyin_to_meaning: 3 }),
      card(2, { pinyin_to_meaning: -1 }, ['pinyin_to_meaning']),
    ]
    expect(summary(cards)).toEqual([])
    expect(summary(cards, 2)).toEqual(['1 Read'])
  })

  test('continuing does not bring up Speak and Listen on the day Read was learned', () => {
    const learned = card(1, {
      hanzi_to_meaning: 1.5,
      hanzi_to_pinyin: 1.5,
      meaning_to_hanzi: 1,
      meaning_to_pinyin: 1,
      pinyin_to_meaning: 1,
    })
    for (const direction of learned.directions) {
      if (!direction.direction.startsWith('hanzi')) direction.reps = 0
    }
    expect(summary([learned], 2)).toEqual(['1 Read'])
    // the next day, although 24 hours have not passed yet
    expect(summary([learned], 2, inDays(0.9))).toEqual([
      '1 Speak',
      '1 Listen',
      '1 Read',
    ])
  })

  test('does not ask or wait for an answer that is turned off', () => {
    const {
      items: [item],
    } = buildSession(
      [card(1, { hanzi_to_meaning: -1 }, ['hanzi_to_pinyin'])],
      NOW,
    )
    expect(item.directions.map((d) => d.direction)).toEqual([
      'hanzi_to_meaning',
    ])
  })

  test('puts the longest due first and spreads the prompts of one card', () => {
    const cards = [
      card(1, { hanzi_to_meaning: -1, pinyin_to_meaning: -5 }),
      card(2, { meaning_to_hanzi: -3, hanzi_to_pinyin: -2 }),
    ]
    expect(summary(cards)).toEqual(['1 Listen', '2 Speak', '2 Read', '1 Read'])
  })
})

describe('a limited session', () => {
  const ALL = {
    hanzi_to_meaning: -2,
    hanzi_to_pinyin: -2,
    meaning_to_hanzi: -2,
    meaning_to_pinyin: -2,
    pinyin_to_meaning: -2,
  }
  const newCard = (id: number) => {
    const result = card(id, ALL)
    for (const direction of result.directions) {
      direction.reps = 0
      direction.state = 'new'
    }
    return result
  }
  const session = (cards: FlashcardDto.Output.Get[], limit: number) => {
    const { items, waiting } = buildSession(cards, NOW, 0, limit)
    return {
      items: items.map((item) => `${item.flashcard.id} ${item.skill}`),
      waiting,
    }
  }

  test('starts new words with Read, and each takes the room of three prompts', () => {
    expect(session([1, 2, 3, 4].map(newCard), 8)).toEqual({
      items: ['1 Read', '2 Read'],
      waiting: 2,
    })
  })

  test('takes reviews before new words, even if those wait longer', () => {
    const cards = [newCard(1), card(2, { hanzi_to_meaning: -1 })]
    const { items, waiting } = session(cards, 4)
    expect(items.toSorted()).toEqual(['1 Read', '2 Read'])
    expect(waiting).toBe(0)
    expect(session(cards, 1).items).toEqual(['2 Read'])
  })

  test('counts a new word once, also if Speak and Listen both start it', () => {
    const cards = [newCard(1), newCard(2)]
    for (const { directions } of cards) {
      for (const d of directions) d.isActive = !d.direction.startsWith('hanzi')
    }
    expect(session(cards, 8)).toEqual({
      items: ['1 Speak', '2 Speak', '1 Listen', '2 Listen'],
      waiting: 0,
    })
  })

  test('of five minutes has about 30 prompts', () => {
    expect(promptsPerSession(5)).toBe(30)
  })
})

test('intervals are shown in the largest fitting unit', () => {
  const minute = 1 / 24 / 60
  expect(
    [0, minute, 27 * minute, 0.0506, 0.98, 1, 4.78, 360].map(formatInterval),
  ).toEqual(['1m', '1m', '27m', '1h', '24h', '1d', '5d', '360d'])
})

test('ratings are complete only when every answer has one', () => {
  const {
    items: [{ directions }],
  } = buildSession([card(1, { hanzi_to_meaning: -1 })], NOW)
  expect(buildRatings(directions, { hanzi_to_meaning: 'good' })).toBeNull()
  expect(
    buildRatings(directions, {
      hanzi_to_meaning: 'good',
      hanzi_to_pinyin: 'again',
      pinyin_to_meaning: 'easy', // belongs to another prompt
    }),
  ).toEqual([
    {
      direction: 'hanzi_to_meaning',
      rating: 'good',
      reps: 2,
      lastReview: LAST_REVIEW,
    },
    {
      direction: 'hanzi_to_pinyin',
      rating: 'again',
      reps: 2,
      lastReview: LAST_REVIEW,
    },
  ])
})

test('undo names only the rated answers, as they were saved', () => {
  const saved = card(1, {})
  const ratings = buildRatings([saved.directions[2]!], {
    [saved.directions[2]!.direction]: 'good',
  })!
  saved.directions[2]!.reps = 3
  expect(buildUndo(ratings, saved)).toEqual([
    { direction: ratings[0]!.direction, reps: 3, lastReview: LAST_REVIEW },
  ])
})

test('a session limited to one skill asks nothing else', () => {
  const both = card(1, { hanzi_to_meaning: -1, pinyin_to_meaning: -1 })
  const { items, waiting } = buildSession([both], NOW, 0, Infinity, 'Listen')
  expect(items.map(({ skill }) => skill)).toEqual(['Listen'])
  expect(waiting).toBe(0)
})
