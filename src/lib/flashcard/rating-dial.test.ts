import { expect, test } from 'bun:test'
import {
  dialHub,
  dialPart,
  dialRing,
  DIAL_SIZE,
  type DialPart,
  type DialShape,
} from './rating-dial'

const PARTS: DialPart[] = ['cap', 'again', 'good', 'easy']
const all = [0, 1].flatMap((ring) =>
  PARTS.map((part) => ({ ring, part, shape: dialPart(ring, part) })),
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
    const parts = PARTS.map((part) => limits(dialPart(ring, part)))
    for (const [index, part] of parts.slice(1).entries())
      expect(part.from).toBeGreaterThan(parts[index].to)
  }
  expect(limits(dialPart(1, 'good')).outer).toBeLessThan(
    limits(dialPart(0, 'good')).inner,
  )
  expect(limits(dialHub()).outer).toBeLessThan(
    limits(dialPart(1, 'good')).inner,
  )
})

test('every rating is large enough for a thumb, and Good is the largest', () => {
  for (const ring of [0, 1]) {
    const arc = (part: DialPart) => {
      const { inner, outer, from, to } = limits(dialPart(ring, part))
      expect(outer - inner).toBeGreaterThan(44)
      return (((to - from) * Math.PI) / 180) * ((inner + outer) / 2)
    }
    // the gap also reacts to nothing, so it counts half for each side
    expect(arc('easy') + 1.5).toBeGreaterThan(43.5)
    expect(arc('again')).toBeGreaterThan(arc('easy'))
    expect(arc('good')).toBeGreaterThan(arc('again'))
  }
})

test('the dial fits a narrow phone', () => {
  const { side, width, bottom, height } = dialRing(0)
  expect(side + width).toBeLessThanOrEqual(DIAL_SIZE)
  expect(bottom + height).toBeLessThanOrEqual(DIAL_SIZE)
  expect(DIAL_SIZE).toBeLessThan(320)
})

test('the left hand gets the mirror image', () => {
  for (const { ring, part, shape } of all) {
    const left = dialPart(ring, part, true)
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
