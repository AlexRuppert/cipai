/** The levels of HSK 3.0. The last one stands for 7 to 9, which share their words. */
export const HSK_LEVELS = [1, 2, 3, 4, 5, 6, 7]
const HIGHEST = HSK_LEVELS.length
/** How many words the levels 1 to 6 have together. */
const SIZES = [500, 1272, 2245, 3245, 4316, 5456]
/** How many words the syllabus has at each level itself. */
export const OFFICIAL_SIZES = [295, 203, 492, 984, 1554, 1695, 4900]
/** Of entries whose frequency is not known, which are often easy, such as 吃完. */
export const NO_RANK = 999_999

/** As in the dictionary, where only words of the syllabus have one of the levels in `hsk`. */
export interface Leveled {
  hsk: number
  rank: number
}

/** The level whose number of most frequent words includes this one. */
export const levelOfRank = (rank: number) =>
  1 + SIZES.filter((size) => rank > size).length

/** The level of the syllabus, or else an estimate. Null if the frequency is unknown too. */
export function hskOf({
  hsk,
  rank,
}: Leveled): { level: number; isEstimate: boolean } | null {
  if (HSK_LEVELS.includes(hsk)) return { level: hsk, isEstimate: false }
  return rank > 0 && rank < NO_RANK
    ? { level: levelOfRank(rank), isEstimate: true }
    : null
}

export const nameOfLevel = (level: number) =>
  level === HIGHEST ? '7–9' : `${level}`

/** An estimate has a sign: "≈ 5", and "≈ 7+" for everything that is rarer. */
export const describeEstimate = (level: number) =>
  `≈ ${level}${level === HIGHEST ? '+' : ''}`

/** "3", "7–9", "≈ 5" or null. */
export function describeHsk(word: Leveled): string | null {
  const own = hskOf(word)
  if (!own) return null
  return own.isEstimate ? describeEstimate(own.level) : nameOfLevel(own.level)
}
