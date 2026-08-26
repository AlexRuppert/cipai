import type { CardDirection, FsrsRating } from '@/server/db/schema'
import { match, P } from 'ts-pattern'

export interface SubmittedRating {
  direction: CardDirection
  rating: FsrsRating
}

export function buildSubmittedRatings(
  currentRating: Record<CardDirection, FsrsRating | null>,
  directions: CardDirection[],
): SubmittedRating[] {
  return directions.flatMap((direction) => {
    const rating = currentRating[direction]
    return rating ? [{ direction, rating }] : []
  })
}

export function advanceReviewIndex(
  currentIndex: number,
  total: number,
): number {
  if (total <= 0) {
    return 0
  }

  return Math.min(currentIndex + 1, total)
}

export function getCompatibleDirections(
  direction: CardDirection,
): CardDirection[] {
  /*switch (direction) {
    case 'hanzi_to_meaning':
      return ['hanzi_to_pinyin', 'hanzi_to_meaning']
    case 'hanzi_to_pinyin':
      return ['hanzi_to_pinyin', 'hanzi_to_meaning']
    case 'meaning_to_hanzi':
      return ['meaning_to_pinyin', 'meaning_to_hanzi']
    case 'meaning_to_pinyin':
      return ['meaning_to_pinyin', 'meaning_to_hanzi']
    case 'pinyin_to_meaning':
      return ['pinyin_to_meaning']
    default:
      break
  }*/

  const compatibles: CardDirection[] = match<CardDirection, CardDirection[]>(
    direction,
  )
    .with('hanzi_to_meaning', () => ['hanzi_to_pinyin', 'hanzi_to_meaning'])
    .with('hanzi_to_pinyin', () => ['hanzi_to_pinyin', 'hanzi_to_meaning'])
    .with('meaning_to_hanzi', () => ['meaning_to_pinyin', 'meaning_to_hanzi'])
    .with('meaning_to_pinyin', () => ['meaning_to_pinyin', 'meaning_to_hanzi'])
    .with('pinyin_to_meaning', () => ['pinyin_to_meaning'])

    .exhaustive()

  return compatibles
}

export function getLabelForDirectionRating(direction: CardDirection): string {
  return match<CardDirection, string>(direction)
    .with('hanzi_to_meaning', () => 'Meaning')
    .with('hanzi_to_pinyin', () => 'Pinyin')
    .with('meaning_to_hanzi', () => 'Hanzi')
    .with('meaning_to_pinyin', () => 'Pinyin')
    .with('pinyin_to_meaning', () => 'Meaning')
    .exhaustive()
}
