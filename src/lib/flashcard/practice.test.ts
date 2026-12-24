import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { CardDirectionEnum, type CardDirection } from '@/server/db/schema'
import { expect, test } from 'bun:test'
import {
  afterPractice,
  countPracticeSteps,
  createPractice,
  wordsPerPractice,
} from './practice'
import { afterLook, summarize, type Session } from './session'

type PracticeCard = FlashcardDto.Output.PracticePage['items'][number]

function card(
  id: number,
  forgotten: Partial<Record<CardDirection, number>> = {},
  reps = 3,
) {
  return {
    id,
    similar: [],
    directions: CardDirectionEnum.map((direction) => ({
      direction,
      isActive: true,
      reps,
      state: reps ? 'reviewing' : 'new',
      stability: direction === 'pinyin_to_meaning' ? 2 : 9,
      lapses: forgotten[direction] ?? 0,
    })),
  } as unknown as PracticeCard
}

const show = ({ steps }: Session) =>
  steps.map(
    ({ kind, item, timesRight }) =>
      `${kind} ${item.flashcard.id} ${timesRight}`,
  )

test('practices the skill that was forgotten most, or else the weakest', () => {
  const { steps } = createPractice([
    card(1, { meaning_to_pinyin: 3, hanzi_to_meaning: 2 }),
    card(2),
    card(3, {}, 0),
  ])
  expect(steps.map(({ item }) => `${item.flashcard.id} ${item.skill}`)).toEqual(
    ['1 Speak', '2 Listen'],
  )
  expect(steps[0].item.directions).toHaveLength(2)
})

test('shows each word first and asks until it was right twice', () => {
  let session = createPractice([card(1), card(2)])
  expect(countPracticeSteps(session.steps)).toBe(6)
  session = afterLook(afterLook(session, false), false)
  expect(show(session)).toEqual(['recall 1 0', 'recall 2 0'])

  session = afterPractice(session, false)
  session = afterPractice(session, true)
  expect(show(session)).toEqual(['recall 1 0', 'recall 2 1'])
  expect(countPracticeSteps(session.steps)).toBe(3)

  session = afterPractice(session, true)
  session = afterPractice(session, true)
  expect(show(session)).toEqual(['recall 1 1'])
  session = afterPractice(session, true)
  expect(session.steps).toEqual([])

  const { reviewed, forgotten } = summarize(session)
  expect(reviewed).toBe(2)
  expect(forgotten.map(({ id }) => id)).toEqual([1])
})

test('five minutes are ten words', () => {
  expect(wordsPerPractice(5)).toBe(10)
  expect(wordsPerPractice(0.1)).toBe(1)
})
