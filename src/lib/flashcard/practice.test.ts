import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { CardDirectionEnum, type CardDirection } from '@/server/db/schema'
import { expect, test } from 'bun:test'
import {
  afterPractice,
  afterQuestion,
  canBePracticed,
  countPracticeSteps,
  createPractice,
  createQuestionPractice,
  drawWords,
  poolSize,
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

test('five minutes are six words to judge, or fifteen questions', () => {
  expect(wordsPerPractice(5, 'judge')).toBe(6)
  expect(wordsPerPractice(0.1, 'judge')).toBe(1)
  expect(wordsPerPractice(5, 'questions')).toBe(15)
  // no more can be loaded at once
  expect(wordsPerPractice(15, 'questions')).toBe(20)
})

test('leaves out words that are due within the days', () => {
  const now = new Date('2026-12-29T12:00:00Z')
  const { directions } = card(1)
  const dueIn = (days: number) =>
    directions.map((d) => ({
      ...d,
      due: new Date(now.getTime() + days * 86_400_000),
    }))
  expect(canBePracticed(dueIn(2), now, 3)).toBe(false)
  expect(canBePracticed(dueIn(2), now)).toBe(true)
  expect(canBePracticed(dueIn(4), now, 3)).toBe(true)
})

test('rounds draw from the first words and repeat none', () => {
  const cards = Array.from({ length: 20 }, (_, id) => ({ id }))
  const seen = new Set<number>()
  for (let round = 0; round < 6; round++) {
    const page = cards.slice(0, poolSize(3, seen.size))
    const drawn = drawWords(page, seen, 3)
    expect(drawn).toHaveLength(3)
    for (const { id } of drawn) {
      expect(seen.has(id)).toBe(false)
      expect(id).toBeLessThan(poolSize(3, seen.size))
    }
    for (const { id } of drawn) seen.add(id)
  }
  expect(drawWords(cards, seen, 3)).toHaveLength(2)
})

test('a wrong question comes back until it is right, and counts as missed', () => {
  const items = [1, 2].map((id) => ({
    flashcard: {
      ...card(id),
      phrase: { charText: '服务', pinyinText: 'fu2wu4' },
    } as unknown as PracticeCard,
    skill: 'Read' as const,
    directions: card(id).directions,
    isNewWord: false,
  }))
  let session = createQuestionPractice(items)
  expect(countPracticeSteps(session.steps)).toBe(2)
  session = afterQuestion(session, false)
  expect(session.steps.map(({ item }) => item.flashcard.id)).toEqual([2, 1])
  session = afterQuestion(afterQuestion(session, true), true)
  expect(session.steps).toEqual([])
  const { reviewed, forgotten } = summarize(session)
  expect([reviewed, forgotten.map(({ id }) => id)]).toEqual([2, [1]])
})
