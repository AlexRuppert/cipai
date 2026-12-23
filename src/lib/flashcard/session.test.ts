import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { describe, expect, test } from 'bun:test'
import type { ReviewItem } from './review'
import { afterLook, afterRating, countSteps, createSteps } from './session'

const item = (id: number, isNewWord = false, skill = 'Read') =>
  ({
    flashcard: { id },
    skill,
    directions: [],
    isNewWord,
  }) as unknown as ReviewItem
const show = (steps: ReturnType<typeof createSteps>) =>
  steps.map((step) => `${step.kind} ${step.item.flashcard.id}`)

const NEW_WORDS = [1, 2, 3, 4, 5, 6, 7].map((id) => item(id, true))

describe('a session', () => {
  test('introduces each new word once, and only new words', () => {
    const steps = createSteps([item(1, true), item(2), item(1, true, 'Speak')])
    expect(show(steps)).toEqual(['look 1', 'recall 2', 'recall 1'])
    expect(countSteps(steps)).toBe(4)
  })

  test('asks a new word after five others', () => {
    const steps = afterLook(createSteps(NEW_WORDS), false)
    expect(show(steps).slice(4, 7)).toEqual(['look 6', 'recall 1', 'look 7'])
  })

  test('asks a new word at the end if little else is left', () => {
    const steps = afterLook(createSteps([item(1, true), item(2)]), false)
    expect(show(steps)).toEqual(['recall 2', 'recall 1'])
  })

  test('asks a word at once if the user already knows it', () => {
    const steps = afterLook(createSteps(NEW_WORDS), true)
    expect(show(steps).slice(0, 2)).toEqual(['recall 1', 'look 2'])
  })

  test('repeats only the missed answers', () => {
    const updated = {
      id: 1,
      directions: [
        { direction: 'hanzi_to_meaning', state: 'reviewing', reps: 1 },
        { direction: 'hanzi_to_pinyin', state: 'learning', reps: 1 },
      ],
    } as FlashcardDto.Output.Get
    const steps = createSteps([item(1), item(2)])
    const good = { direction: 'hanzi_to_meaning', rating: 'good' }
    const missed = { direction: 'hanzi_to_pinyin', rating: 'again' }

    const next = afterRating(steps, [good, missed], updated)
    expect(show(next)).toEqual(['recall 2', 'recall 1'])
    expect(next[1].item.directions).toEqual([updated.directions[1]])

    const remembered = { ...missed, rating: 'good' }
    expect(show(afterRating(steps, [remembered], updated))).toEqual([
      'recall 2',
    ])
    expect(show(afterRating(steps, [missed], null))).toEqual(['recall 2'])
  })

  test('repeats a forgotten older word too', () => {
    const updated = {
      id: 1,
      directions: [{ direction: 'hanzi_to_meaning', state: 'relearning' }],
    } as FlashcardDto.Output.Get
    const ratings = [{ direction: 'hanzi_to_meaning', rating: 'again' }]
    const steps = createSteps([item(1), item(2)])
    expect(show(afterRating(steps, ratings, updated))).toEqual([
      'recall 2',
      'recall 1',
    ])
  })
})
