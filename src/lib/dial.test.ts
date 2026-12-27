import { expect, test } from 'bun:test'
import {
  DIAL_LIFT,
  DIAL_SIZE,
  dialBackground,
  dialHeight,
  dialHub,
  dialLeg,
  dialSector,
  dialWidthAt,
  hubLeg,
  ringRadii,
  type DialShape,
} from './dial'
import { RATING_ANGLES, RATINGS } from './flashcard/rating-keys'

const partOf = (
  ring: number,
  rating: (typeof RATINGS)[number],
  isLeft = false,
) => {
  const [from, to] = RATING_ANGLES[rating]
  return dialSector({ ...ringRadii(ring, 2), from, to }, isLeft)
}
const all = [0, 1].flatMap((ring) =>
  RATINGS.map((rating) => ({ ring, rating, shape: partOf(ring, rating) })),
)

/** Radius and angle of a point given from the top left of a box. */
function polar(
  { side, bottom, width, height }: DialShape,
  x: number,
  y: number,
) {
  const fromSide = side + width - x
  const fromBottom = bottom + height - y
  return {
    radius: Math.hypot(fromSide, fromBottom),
    angle: (Math.atan2(fromBottom, fromSide) * 180) / Math.PI,
  }
}

/** The four corners in the path, as radius and angle. */
function corners(shape: DialShape) {
  const points = shape.path
    .split(/(?=[MAL])/)
    .map((command) => command.replace('Z', '').trim().split(' ').slice(-2))
  return points.map(([x, y]) => polar(shape, Number(x), Number(y)))
}

function limits(shape: DialShape) {
  const all = corners(shape)
  const radii = all.map(({ radius }) => radius)
  const angles = all.map(({ angle }) => angle)
  return {
    inner: Math.min(...radii),
    outer: Math.max(...radii),
    from: Math.min(...angles),
    to: Math.max(...angles),
  }
}

test('the middle of the box and the label are inside each part', () => {
  for (const { shape } of all) {
    const { inner, outer, from, to } = limits(shape)
    for (const { radius, angle } of [
      polar(shape, shape.width / 2, shape.height / 2),
      polar(shape, shape.labelX, shape.labelY),
    ]) {
      expect(radius).toBeGreaterThan(inner)
      expect(radius).toBeLessThan(outer)
      expect(angle).toBeGreaterThan(from)
      expect(angle).toBeLessThan(to)
    }
  }
})

test('parts do not overlap and stay outside the hub', () => {
  for (const ring of [0, 1]) {
    const parts = RATINGS.map((rating) => limits(partOf(ring, rating)))
    for (const [index, part] of parts.slice(1).entries())
      expect(part.from).toBeGreaterThan(parts[index]!.to)
  }
  expect(limits(partOf(1, 'good')).outer).toBeLessThan(
    limits(partOf(0, 'good')).inner,
  )
  expect(limits(dialHub()).outer).toBeLessThan(limits(partOf(1, 'good')).inner)
})

test('every rating is large enough for a thumb, and Good is the largest', () => {
  for (const ring of [0, 1]) {
    const arc = (rating: (typeof RATINGS)[number]) => {
      const { inner, outer, from, to } = limits(partOf(ring, rating))
      expect(outer - inner).toBeGreaterThan(44)
      return (((to - from) * Math.PI) / 180) * ((inner + outer) / 2)
    }
    for (const rating of RATINGS) expect(arc(rating)).toBeGreaterThan(64)
    expect(arc('good')).toBeGreaterThan(arc('again'))
    expect(arc('good')).toBeGreaterThan(arc('easy'))
  }
})

test('a single ring is the inner one, which is nearer to the thumb', () => {
  expect(ringRadii(0, 1)).toEqual(ringRadii(1, 2))
  expect(ringRadii(0, 2).inner).toBeGreaterThan(ringRadii(1, 2).outer)
})

test('the legs are as wide as what they continue', () => {
  for (const ring of [0, 1]) {
    const radii = ringRadii(ring, 2)
    const background = dialBackground(radii)
    const leg = dialLeg(radii)
    expect(leg.side + leg.width).toBe(background.side + background.width)
    expect(leg.side).toBe(radii.inner - 2)
  }
  const hub = dialHub()
  expect(hubLeg.side).toBe(0)
  expect(hubLeg.width).toBeCloseTo(hub.side + hub.width, 1)
})

test('the dial fits a narrow phone', () => {
  const { side, width, bottom, height } = dialBackground(ringRadii(0, 2))
  expect(side + width).toBeLessThanOrEqual(DIAL_SIZE)
  expect(bottom + height + DIAL_LIFT).toBeLessThanOrEqual(dialHeight(2))
  expect(DIAL_SIZE).toBeLessThan(320)
})

test('the left hand gets the mirror image', () => {
  for (const { ring, rating, shape } of all) {
    const left = partOf(ring, rating, true)
    expect(left).toMatchObject({
      side: shape.side,
      bottom: shape.bottom,
      width: shape.width,
      height: shape.height,
      labelY: shape.labelY,
    })
    expect(left.labelX).toBeCloseTo(shape.width - shape.labelX, 1)
  }
})

test('a single ring is lower and leaves more room for the card', () => {
  const top = (count: number) => {
    const { bottom, height } = dialBackground(ringRadii(0, count))
    return bottom + height + DIAL_LIFT
  }
  expect(dialHeight(2)).toBeCloseTo(top(2), 1)
  expect(dialHeight(1)).toBeCloseTo(top(1), 1)
  expect(dialHeight(1)).toBeLessThan(dialHeight(2))
})

test('both buttons to hear a word fit beside the dial, as in ToneQuestion', () => {
  const [INSET, LARGE, GAP, SMALL] = [4, 56, 8, 48]
  for (const rings of [1, 2]) {
    const free = 320 - dialWidthAt(dialHeight(rings) - LARGE, rings)
    expect(free).toBeGreaterThanOrEqual(INSET + LARGE + GAP + SMALL)
  }
})
