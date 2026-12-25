import type { Tone } from './tones'

/** One syllable to answer. */
export interface Syllable {
  label: string
  tones: Tone[]
  chosen: Tone | null
  /** Null until all syllables are answered. */
  right: Tone | null
}

export type ToneState = 'open' | 'chosen' | 'right' | 'wrong' | 'other'

export function stateOf(
  tone: Tone,
  { chosen, right }: Pick<Syllable, 'chosen' | 'right'>,
): ToneState {
  if (right === tone) return 'right'
  if (chosen === tone) return right === null ? 'chosen' : 'wrong'
  return chosen === null ? 'open' : 'other'
}

/** Filled, because an outline or a tint is easy to miss. */
export const TONE_LOOKS: Record<ToneState, string> = {
  open: 'bg-surface-200-800',
  chosen: 'bg-primary-200 text-primary-950',
  right: 'bg-success-800 text-white',
  wrong: 'bg-error-500 text-white',
  other: 'bg-surface-200-800 opacity-50',
}

/**
 * The syllables from the outer ring of the dial to the inner one. The rings are read from left
 * to right: from the right corner, the outer one is further left.
 */
export function ringOrder(count: number, isLeft: boolean): number[] {
  const order = Array.from({ length: count }, (_, index) => index)
  return isLeft ? order.toReversed() : order
}

/** Where the parts of a ring begin and end, so that the first is on the left. */
export function splitRing(
  count: number,
  isLeft: boolean,
): { from: number; to: number }[] {
  const size = 90 / count
  const parts = Array.from({ length: count }, (_, i) => ({
    from: i * size,
    to: (i + 1) * size,
  }))
  // angles start at the bottom, which is on the right in the left corner
  return isLeft ? parts.toReversed() : parts
}
