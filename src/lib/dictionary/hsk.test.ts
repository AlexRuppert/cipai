import levels from '@/assets/data/hsk/levels.json'
import { expect, test } from 'bun:test'
import { describeHsk, hskOf, nameOfLevel, OFFICIAL_SIZES } from './hsk'

test('a word of the syllabus has its level, others an estimate by frequency', () => {
  const cases: [hsk: number, rank: number, text: string | null][] = [
    [3, 40_000, '3'],
    [7, 1, '7–9'],
    [999_999, 500, '≈ 1'],
    [999_999, 501, '≈ 2'],
    [999_999, 2771, '≈ 4'],
    [999_999, 5457, '≈ 7+'],
    [999_999, 80_000, '≈ 7+'],
    // nothing is known, as of entries by AI
    [999_999, 999_999, null],
    [0, 0, null],
  ]
  for (const [hsk, rank, text] of cases)
    expect(describeHsk({ hsk, rank })).toBe(text)
  expect(hskOf({ hsk: 2, rank: 9000 })).toEqual({ level: 2, isEstimate: false })
  expect(hskOf({ hsk: 999_999, rank: 9000 })).toEqual({
    level: 7,
    isEstimate: true,
  })
})

test('the highest level stands for three', () => {
  expect([1, 6, 7].map(nameOfLevel)).toEqual(['1', '6', '7–9'])
})

test('the sizes are those of the syllabus', () => {
  // some words are taught with a second reading, which is no word of its own
  const sizes = Object.values(levels).map(
    (words) => new Set(words.map((word) => word.split(' ')[0])).size,
  )
  sizes.forEach((size, index) =>
    expect(Math.abs(size - OFFICIAL_SIZES[index]!)).toBeLessThan(40),
  )
})
