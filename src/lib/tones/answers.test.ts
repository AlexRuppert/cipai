import { expect, test } from 'bun:test'
import { DIAL_SIZE, dialSector, type DialShape } from '../flashcard/rating-dial'
import { ringsFor, splitRing, stateOf } from './answers'

test('a choice is marked at once, and as right or wrong after the answer', () => {
  const states = (chosen: 2 | null, right: 2 | 3 | null) =>
    ([2, 3, 4] as const).map((tone) => stateOf(tone, { chosen, right }))
  expect(states(null, null)).toEqual(['open', 'open', 'open'])
  expect(states(2, null)).toEqual(['chosen', 'other', 'other'])
  expect(states(2, 2)).toEqual(['right', 'other', 'other'])
  expect(states(2, 3)).toEqual(['wrong', 'right', 'other'])
})

const shapesOf = (isLeft: boolean) =>
  ringsFor(2, isLeft).map((radii, index) =>
    splitRing(4 + index, isLeft).map((part) =>
      dialSector({ ...radii, ...part }, isLeft),
    ),
  )
/** From the left edge of the dial. */
const xOf = ({ side, width, labelX }: DialShape, isLeft: boolean) =>
  isLeft ? side + labelX : DIAL_SIZE - side - width + labelX

test.each([false, true])('the order is from left to right (%p)', (isLeft) => {
  const rings = shapesOf(isLeft)
  for (const ring of rings) {
    const xs = ring.map((shape) => xOf(shape, isLeft))
    expect(xs).toEqual(xs.toSorted((a, b) => a - b))
  }
  // along the bottom, where both rings are side by side
  const lowest = rings.map(
    (ring) => ring.toSorted((a, b) => a.bottom - b.bottom)[0]!,
  )
  expect(xOf(lowest[0]!, isLeft)).toBeLessThan(xOf(lowest[1]!, isLeft))
})

test('every tone is large enough for a thumb', () => {
  for (const isLeft of [false, true])
    for (const [index, { inner, outer }] of ringsFor(2, isLeft).entries())
      for (const { from, to } of splitRing(4 + index, isLeft)) {
        expect(outer - inner).toBeGreaterThan(44)
        const arc = (((to - from) * Math.PI) / 180) * ((inner + outer) / 2)
        expect(arc).toBeGreaterThan(44)
      }
})
