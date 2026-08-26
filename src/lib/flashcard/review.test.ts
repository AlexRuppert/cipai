import { describe, expect, test } from 'bun:test'
import { advanceReviewIndex, buildSubmittedRatings } from './review'
import type { CardDirection, FsrsRating } from '@/server/db/schema'

describe('buildSubmittedRatings', () => {
  test('filters out unanswered directions and keeps valid selections', () => {
    const currentRating: Record<CardDirection, FsrsRating | null> = {
      hanzi_to_meaning: 'good',
      hanzi_to_pinyin: null,
      meaning_to_hanzi: 'easy',
      meaning_to_pinyin: null,
      pinyin_to_meaning: 'again',
    }

    expect(
      buildSubmittedRatings(currentRating, [
        'hanzi_to_meaning',
        'hanzi_to_pinyin',
        'meaning_to_hanzi',
        'pinyin_to_meaning',
      ]),
    ).toEqual([
      { direction: 'hanzi_to_meaning', rating: 'good' },
      { direction: 'meaning_to_hanzi', rating: 'easy' },
      { direction: 'pinyin_to_meaning', rating: 'again' },
    ])
  })
})

describe('advanceReviewIndex', () => {
  test('moves to the next index while remaining within session bounds', () => {
    expect(advanceReviewIndex(0, 3)).toBe(1)
    expect(advanceReviewIndex(2, 3)).toBe(3)
    expect(advanceReviewIndex(3, 3)).toBe(3)
  })
})
