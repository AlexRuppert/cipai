export const WORDS_PER_SEGMENT = 5
export const SEGMENTS_PER_STALK = 10

/** More would not be told apart on a phone. */
const MAX_STALKS = 60

/** The segments of each stalk, for the most words known so far. One word is a start. */
export function growBamboo(words: number): number[] {
  const segments = Math.ceil(words / WORDS_PER_SEGMENT)
  const stalks = Math.ceil(segments / SEGMENTS_PER_STALK)
  return Array.from({ length: Math.min(stalks, MAX_STALKS) }, (_, i) =>
    Math.min(SEGMENTS_PER_STALK, segments - i * SEGMENTS_PER_STALK),
  )
}
