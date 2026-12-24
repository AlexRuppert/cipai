/**
 * The shapes of the rating dial: a quarter circle around a corner at the bottom of the
 * screen. Lengths are pixels from that corner, angles are degrees from the bottom edge.
 */
import type { ReviewRating } from './review'

/** Good is the normal answer and the easiest to hit; Easy is meant to be rare. */
const ANGLES = {
  cap: [0, 14],
  again: [14, 36],
  good: [36, 70],
  easy: [70, 90],
} as const satisfies Record<ReviewRating | 'cap', readonly [number, number]>

export type DialPart = keyof typeof ANGLES

const HUB_RADIUS = 84
const OUTER = { inner: 176, outer: 260 }
const INNER = { inner: 88, outer: 172 }
export const DIAL_SIZE = OUTER.outer + 2

/** Space between two parts of a ring. */
const GAP = 3
/** How far the background of a ring reaches beyond its parts. */
const RIM = 2

export interface DialShape {
  /** Distances of the box from the corner. */
  side: number
  bottom: number
  width: number
  height: number
  /** For `clip-path: path()`, inside the box. */
  path: string
  /** The middle of the shape, from the top left of the box. */
  labelX: number
  labelY: number
}

export interface Radii {
  inner: number
  outer: number
}

interface Sector extends Radii {
  from: number
  to: number
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180
const round = (value: number) => Math.round(value * 100) / 100

function shapeOf(sector: Sector, gap: number, isLeft: boolean): DialShape {
  const { inner, outer, from, to } = sector
  /** The gap is equally wide at every radius; the edges of the dial have none. */
  const start = (radius: number) =>
    toRadians(from) + (from > 0 ? gap / 2 / radius : 0)
  const end = (radius: number) =>
    toRadians(to) - (to < 90 ? gap / 2 / radius : 0)

  const side = inner * Math.cos(end(inner))
  const farSide = outer * Math.cos(start(outer))
  const bottom = inner * Math.sin(start(inner))
  const top = outer * Math.sin(end(outer))

  const point = (radius: number, angle: number): [number, number] => {
    const x = radius * Math.cos(angle)
    return [
      round(isLeft ? x - side : farSide - x),
      round(top - radius * Math.sin(angle)),
    ]
  }
  const at = (radius: number, angle: number) => point(radius, angle).join(' ')
  const forward = isLeft ? 0 : 1
  const [labelX, labelY] = point(
    (inner + outer) / 2,
    toRadians((from + to) / 2),
  )
  return {
    side: round(side),
    bottom: round(bottom),
    width: round(farSide - side),
    height: round(top - bottom),
    path: [
      `M ${at(outer, start(outer))}`,
      `A ${outer} ${outer} 0 0 ${forward} ${at(outer, end(outer))}`,
      `L ${at(inner, end(inner))}`,
      `A ${inner} ${inner} 0 0 ${1 - forward} ${at(inner, start(inner))}`,
      'Z',
    ].join(' '),
    labelX,
    labelY,
  }
}

/** Ring 0 is the outer one. */
const ringRadii = (ring: number) => (ring === 0 ? OUTER : INNER)

export function dialPart(
  ring: number,
  part: DialPart,
  isLeft = false,
): DialShape {
  const [from, to] = ANGLES[part]
  return dialSector({ ...ringRadii(ring), from, to }, isLeft)
}

/** Any part of a ring, for dials that are divided in another way. */
export const dialSector = (sector: Sector, isLeft = false): DialShape =>
  shapeOf(sector, GAP, isLeft)

/** The background of a whole ring, visible around its parts. */
export const dialRing = (ring: number, isLeft = false): DialShape =>
  dialBackground(ringRadii(ring), isLeft)

export function dialBackground(
  { inner, outer }: Radii,
  isLeft = false,
): DialShape {
  const sector = { inner: inner - RIM, outer: outer + RIM, from: 0, to: 90 }
  return shapeOf(sector, 0, isLeft)
}

export const dialHub = (isLeft = false, radius = HUB_RADIUS): DialShape =>
  shapeOf({ inner: 0.01, outer: radius, from: 0, to: 90 }, 0, isLeft)
