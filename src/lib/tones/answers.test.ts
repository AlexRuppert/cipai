import { expect, test } from 'bun:test'
import { DIAL_SIZE, dialSector, ringRadii, type DialShape } from '../dial'
import { ringOrder, splitRing, stateOf } from './answers'

test('a choice is marked at once, and as right or wrong after the answer', () => {
  const states = (chosen: 2 | null, right: 2 | 3 | null) =>
    ([2, 3, 4] as const).map((tone) => stateOf(tone, { chosen, right }))
  expect(states(null, null)).toEqual(['open', 'open', 'open'])
  expect(states(2, null)).toEqual(['chosen', 'other', 'other'])
  expect(states(2, 2)).toEqual(['right', 'other', 'other'])
  expect(states(2, 3)).toEqual(['wrong', 'right', 'other'])
})

/** By syllable, with four tones for the first and five for the second. */
const shapesOf = (isLeft: boolean) => {
  const order = ringOrder(2, isLeft)
  return [0, 1].map((syllable) =>
    splitRing(4 + syllable, isLeft).map((part) =>
      dialSector({ ...ringRadii(order.indexOf(syllable), 2), ...part }, isLeft),
    ),
  )
}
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
  for (const ring of [0, 1])
    for (const count of [4, 5])
      for (const { from, to } of splitRing(count, false)) {
        const { inner, outer } = ringRadii(ring, 2)
        expect(outer - inner).toBeGreaterThan(44)
        const arc = (((to - from) * Math.PI) / 180) * ((inner + outer) / 2)
        expect(arc).toBeGreaterThan(50)
      }
})
