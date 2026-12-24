const DAY_MS = 24 * 60 * 60 * 1000
/** The average time from one new moon to the next. */
const MONTH_DAYS = 29.530588853
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)

/** From 0 (new moon) over 0.5 (full moon) to 1; an approximation that can be wrong by over half a day. */
export function moonPhase(at: Date): number {
  const months = (at.getTime() - KNOWN_NEW_MOON) / DAY_MS / MONTH_DAYS
  return months - Math.floor(months)
}

/** The lit share of the disc, from 0 to 1. */
export const moonLight = (phase: number) =>
  (1 - Math.cos(2 * Math.PI * phase)) / 2

/** The lit part of a moon around 0, 0 as an SVG path, as seen from the northern half of the earth. */
export function moonPath(phase: number, radius: number): string {
  const isGrowing = phase < 0.5
  const isCrescent = moonLight(phase) < 0.5
  // Half a circle at the edge, then half an ellipse back along the shadow.
  const shadow = Math.abs(Math.cos(2 * Math.PI * phase)) * radius
  const edge = isGrowing ? 1 : 0
  const back = isGrowing === isCrescent ? 0 : 1
  return (
    `M0 ${-radius}A${radius} ${radius} 0 0 ${edge} 0 ${radius}` +
    `A${shadow.toFixed(2)} ${radius} 0 0 ${back} 0 ${-radius}Z`
  )
}
