/**
 * The shapes of the dial: a quarter circle around a corner near the bottom of the screen,
 * with legs down to the edge. Lengths are pixels from that corner, angles are degrees from
 * its bottom side.
 */
import type { ClassValue } from 'svelte/elements'
import type { KeyAttributes } from './shortcuts'

/** Far enough out that the thumb need not curl; its outer edge is the part that is tapped. */
const HUB_RADIUS = 120
const OUTER = { inner: 212, outer: 296 }
const INNER = { inner: 124, outer: 208 }

/** Space between two parts of a ring. */
const GAP = 3
/** How far the background of a ring reaches beyond its parts. */
export const RIM = 2
export const DIAL_SIZE = OUTER.outer + RIM
/** How far the corner of the circle is above the safe area; the legs fill the space. */
export const DIAL_LIFT = 28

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

/** A button in a ring. */
export interface DialButton {
  /** Also tells the buttons of a ring apart. */
  label: string
  from: number
  to: number
  class: ClassValue
  isPressed: boolean
  disabled?: boolean
  keys?: KeyAttributes
  onclick: () => void
}

export interface DialRing<Button extends DialButton = DialButton> {
  label: string
  parts: Button[]
  /** The part of the ring below the circle. */
  legClass: string
  legText?: string
  /** Outlined. */
  isMarked?: boolean
}

/** The button in the corner. */
export type DialHub = Pick<
  DialButton,
  'label' | 'disabled' | 'keys' | 'onclick'
> & {
  class: string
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

function shapeOf(
  sector: Sector,
  gap: number,
  isLeft: boolean,
  labelRadius = (sector.inner + sector.outer) / 2,
): DialShape {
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
  const [labelX, labelY] = point(labelRadius, toRadians((from + to) / 2))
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

/** Ring 0 is the outer one. A single ring is the inner one, which is nearer to the thumb. */
export const ringRadii = (ring: number, count: number): Radii =>
  ring === 0 && count > 1 ? OUTER : INNER

/** From the safe area to the highest point. */
export const dialHeight = (ringCount: number) =>
  ringRadii(0, ringCount).outer + RIM + DIAL_LIFT

/** How much of the width the dial takes at a height above the safe area. */
export function dialWidthAt(height: number, ringCount: number) {
  const radius = ringRadii(0, ringCount).outer + RIM
  const above = Math.max(0, height - DIAL_LIFT)
  return above >= radius ? 0 : Math.sqrt(radius ** 2 - above ** 2)
}

/** Any part of a ring. */
export const dialSector = (sector: Sector, isLeft = false): DialShape =>
  shapeOf(sector, GAP, isLeft)

/** The background of a whole ring, visible around its parts. */
export function dialBackground(
  { inner, outer }: Radii,
  isLeft = false,
): DialShape {
  const sector = { inner: inner - RIM, outer: outer + RIM, from: 0, to: 90 }
  return shapeOf(sector, 0, isLeft)
}

export const dialHub = (isLeft = false): DialShape =>
  shapeOf(
    { inner: 0.01, outer: HUB_RADIUS, from: 0, to: 90 },
    0,
    isLeft,
    // out towards the edge that the thumb reaches
    HUB_RADIUS * 0.68,
  )

/** Where a ring continues straight down to the edge of the screen. */
export const dialLeg = ({ inner, outer }: Radii) => ({
  side: inner - RIM,
  width: outer - inner + 2 * RIM,
})
export const hubLeg = { side: 0, width: HUB_RADIUS }
