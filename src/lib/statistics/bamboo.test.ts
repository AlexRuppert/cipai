import { expect, test } from 'bun:test'
import {
  drawSurprises,
  GROVE_HEIGHT,
  GROVE_WIDTH,
  growBamboo,
  layOutGrove,
  surpriseChances,
} from './bamboo'

const stalksOf = (words: number) =>
  layOutGrove(words).flatMap(({ stalks }) => stalks)

test('the bamboo starts with one word and adds stalks', () => {
  expect(growBamboo(0)).toEqual([])
  expect(growBamboo(1)).toEqual([1])
  expect(growBamboo(50)).toEqual([10])
  expect(growBamboo(63)).toEqual([10, 3])
  expect(growBamboo(5000)).toEqual(Array(100).fill(10))
  expect(growBamboo(100_000)).toHaveLength(200)
})

test('the grove shows every segment', () => {
  for (const words of [0, 1, 63, 700, 5000, 100_000]) {
    const stalks = stalksOf(words).toSorted((a, b) => a.index - b.index)
    expect(stalks.map(({ segments }) => segments)).toEqual(growBamboo(words))
  }
})

test('stalks keep their place and shape when others join', () => {
  const later = new Map(stalksOf(10_000).map((stalk) => [stalk.index, stalk]))
  for (const { index, body, leaves } of stalksOf(5000)) {
    expect(later.get(index)).toMatchObject({ body, leaves })
  }
})

test('everything stays inside the picture', () => {
  for (const words of [1, 12, 63, 3000, 5000, 10_000]) {
    for (const { body, shoot, rings, shine, leaves } of stalksOf(words)) {
      const numbers = [body, shoot, rings, shine, ...leaves]
        .join(' ')
        .match(/-?\d+(\.\d+)?/g)!
        .map(Number)
      const x = numbers.filter((_, i) => i % 2 === 0)
      const y = numbers.filter((_, i) => i % 2 === 1)
      expect(Math.min(...x)).toBeGreaterThan(0)
      expect(Math.max(...x)).toBeLessThan(GROVE_WIDTH)
      expect(Math.min(...y)).toBeGreaterThan(0)
      expect(Math.max(...y)).toBeLessThan(GROVE_HEIGHT)
    }
  }
})

test('stalks at the same depth do not cover each other, even with 10,000 words', () => {
  for (const { stalks } of layOutGrove(10_000)) {
    // the left and right end of the first segment
    const feet = stalks
      .map(({ body }) => body.slice(0, body.indexOf('Z')).match(/[\d.]+/g)!)
      .map((numbers) => [Number(numbers[0]), Number(numbers.at(-2))] as const)
      .toSorted((a, b) => a[0] - b[0])
    for (const [i, [left]] of feet.entries()) {
      if (i > 0) expect(left).toBeGreaterThan(feet[i - 1]![1] - 0.5)
    }
  }
})

test('surprises become more likely with more words, but never certain', () => {
  const always = () => 0
  expect(drawSurprises(0, always)).toEqual([])
  expect(drawSurprises(1, always)).not.toContain('bird') // nothing to sit on
  expect(drawSurprises(100, always)).toHaveLength(6)
  expect(drawSurprises(100_000, () => 0.99)).toEqual([])

  const steps = [1, 10, 100, 1000, 10_000].map(surpriseChances)
  expect(steps[0]!.fireflies).toBeCloseTo(0.15)
  expect(steps[3]!.fireflies).toBeCloseTo(0.7)
  expect(steps[4]).toEqual(steps[3]!)
  for (const kind of ['fireflies', 'panda', 'bird'] as const) {
    const chances = steps.map((step) => step[kind])
    expect(chances).toEqual(chances.toSorted((a, b) => a - b))
  }
})
