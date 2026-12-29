export interface Point {
  x: number
  y: number
}
export type Stroke = readonly Point[]

/** Strokes use this as the width and height of the pad, whatever its size on the screen. */
export const PAD_SIZE = 100
/** Nearer points add nothing to the shape. */
const MIN_STEP = 1
/** Empty part of the image on each side. */
const MARGIN = 0.08

const round = (value: number) => Math.round(value * 10) / 10

/** Where a finger is on the pad, which it may leave while it draws. */
export function padPoint(
  { x, y }: Point,
  pad: { left: number; top: number; width: number; height: number },
): Point {
  const within = (value: number) =>
    round(Math.min(PAD_SIZE, Math.max(0, value * PAD_SIZE)))
  return {
    x: within((x - pad.left) / pad.width),
    y: within((y - pad.top) / pad.height),
  }
}

export function extend(stroke: Stroke, point: Point): Stroke {
  const last = stroke.at(-1)
  if (last && Math.hypot(point.x - last.x, point.y - last.y) < MIN_STEP)
    return stroke
  return [...stroke, point]
}

/** A line of no length would not be drawn, so a dot gets a tiny one. */
export const visible = (stroke: Stroke): Stroke =>
  stroke.length === 1
    ? [stroke[0], { x: stroke[0].x + 0.1, y: stroke[0].y }]
    : stroke

/** Fills a square image with the drawing, so that a small one in a corner is read as well. */
export function fit(strokes: readonly Stroke[], size: number): Stroke[] {
  const points = strokes.flat()
  const range = (values: number[]) => {
    const [min, max] = [Math.min(...values), Math.max(...values)]
    return { middle: (min + max) / 2, length: max - min }
  }
  const x = range(points.map((point) => point.x))
  const y = range(points.map((point) => point.y))
  // a mere dot stays a dot
  const length = Math.max(x.length, y.length) || PAD_SIZE
  const scale = (size * (1 - 2 * MARGIN)) / length
  return strokes.map((stroke) =>
    stroke.map((point) => ({
      x: size / 2 + (point.x - x.middle) * scale,
      y: size / 2 + (point.y - y.middle) * scale,
    })),
  )
}
