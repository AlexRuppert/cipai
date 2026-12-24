import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { addDays } from 'date-fns'
import { expect, test } from 'bun:test'
import { findHighlights, firstSavedAt, isBackAfterPause } from './highlights'
import type { ReviewItem, ReviewRating } from './review'
import { afterRating, afterSave, createSession, type Session } from './session'

type Card = FlashcardDto.Output.Get

const NOW = new Date('2026-12-24T10:00Z')

const card = (
  id: number,
  charText: string,
  values: {
    stability?: number
    lapses?: number
    lastReview?: Date | null
    state?: string
    due?: Date
    reps?: number
  } = {},
) =>
  ({
    id,
    phrase: { charText },
    directions: [
      {
        direction: 'hanzi_to_meaning',
        isActive: true,
        stability: 5,
        lapses: 0,
        reps: 2,
        state: 'reviewing',
        lastReview: addDays(NOW, -5),
        due: addDays(NOW, -1),
        ...values,
      },
    ],
  }) as unknown as Card

/** Asks the words one after the other; the answers change them to the second card. */
function play(...answers: [before: Card, rating: ReviewRating, after: Card][]) {
  let session: Session = createSession(
    answers.map(
      ([flashcard]) =>
        ({
          flashcard,
          directions: flashcard.directions,
          skill: 'Read',
        }) as ReviewItem,
    ),
  )
  for (const [, rating, after] of answers) {
    const { id } = session.steps[0]
    session = afterRating(session, { hanzi_to_meaning: rating })
    session = afterSave(session, id, after)
  }
  return session
}

const after = { lastReview: NOW, due: addDays(NOW, 20), reps: 3 }

test('names words that reached a higher level, the best known first', () => {
  const session = play(
    [card(1, '猫'), 'good', card(1, '猫', { ...after, stability: 10 })],
    [card(2, '狗'), 'good', card(2, '狗', { ...after, stability: 40 })],
    // the same level, a lower one, and the first review
    [card(3, '书'), 'good', card(3, '书', { ...after, stability: 6 })],
    [
      card(4, '茶', { stability: 40 }),
      'again',
      card(4, '茶', { ...after, stability: 2 }),
    ],
    [
      card(5, '水', { reps: 0, state: 'new', lastReview: null }),
      'easy',
      card(5, '水', { ...after, stability: 40 }),
    ],
  )
  expect(findHighlights(session)).toEqual({
    moved: [
      { id: 2, charText: '狗', level: 3 },
      { id: 1, charText: '猫', level: 2 },
    ],
    note: null,
  })
  expect(firstSavedAt(session)).toEqual(NOW)
})

test('names the skill if another one holds the word back', () => {
  const withSpeak = (read: Card) => {
    const [speak] = card(1, '猫', { stability: 2 }).directions
    const directions = [
      ...read.directions,
      { ...speak!, direction: 'meaning_to_hanzi' as const },
    ]
    return { ...read, directions }
  }
  const session = play([
    withSpeak(card(1, '猫')),
    'good',
    withSpeak(card(1, '猫', { ...after, stability: 40 })),
  ])
  expect(findHighlights(session).moved).toEqual([
    { id: 1, charText: '猫', skill: 'Read', level: 3 },
  ])
})

test('looks back at a word that was hard and is known now', () => {
  const before = card(1, '学习', { lapses: 3 })
  const saved = card(1, '学习', { ...after, stability: 6 })
  expect(findHighlights(play([before, 'good', saved])).note).toBe(
    'You forgot 学习 3 times before. This time you knew it.',
  )
  // forgotten first, then right: not yet a success
  expect(
    findHighlights(play([before, 'again', saved], [saved, 'good', saved])).note,
  ).toBeNull()
  // not due, so knowing it proves little
  const early = card(1, '学习', { lapses: 3, due: addDays(NOW, 1) })
  expect(findHighlights(play([early, 'good', saved])).note).toBeNull()
})

test('tells how long a word was kept', () => {
  const long = (id: number, text: string, days: number) =>
    card(id, text, { lastReview: addDays(NOW, -days), stability: 60 })
  const saved = (id: number, text: string) =>
    card(id, text, { ...after, stability: 70 })
  const cat = [long(1, '猫', 47), 'good', saved(1, '猫')] as const
  const dog = [long(2, '狗', 31), 'good', saved(2, '狗')] as const
  expect(findHighlights(play([...cat])).note).toBe(
    'You still knew 猫 after 47 days.',
  )
  expect(findHighlights(play([...dog], [...cat])).note).toBe(
    'You still knew 2 words after a month or longer, 猫 even after 47 days.',
  )
  // a hard word is worth more, and one sentence is enough
  const hard = card(3, '学习', { lapses: 3 })
  expect(
    findHighlights(play([...cat], [hard, 'good', saved(3, '学习')])).note,
  ).toStartWith('You forgot 学习 3 times')
})

test('says nothing about answers that are not saved', () => {
  const start = createSession([
    { flashcard: card(1, '猫'), directions: [] } as unknown as ReviewItem,
  ])
  const session = afterRating(start, { hanzi_to_meaning: 'good' })
  expect(findHighlights(session)).toEqual({ moved: [], note: null })
  expect(firstSavedAt(session)).toBeNull()
})

test('welcomes back after two weeks, but not someone new', () => {
  expect(isBackAfterPause(addDays(NOW, -14), NOW)).toBe(true)
  expect(isBackAfterPause(addDays(NOW, -13), NOW)).toBe(false)
  expect(isBackAfterPause(null, NOW)).toBe(false)
})
