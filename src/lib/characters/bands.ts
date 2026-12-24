import { STEPS } from './overview'

/** Characters that are about as common as each other. */
export interface Band<T> {
  /** Place of its most common character, counted from 1. */
  from: number
  /** Null for the last band, of all that are rarer. */
  to: number | null
  /** How many characters there are to know. */
  size: number
  known: number
  learning: number
  characters: T[]
}

/** The user's characters, which come with the most common first. Leaves out empty bands. */
export function groupByPlace<
  T extends { place: number | null; isKnown: boolean },
>(characters: T[]): Band<T>[] {
  const bands = [...STEPS, null].map((to, i) => ({
    from: (STEPS[i - 1] ?? 0) + 1,
    to,
    characters: [] as T[],
  }))
  for (const character of characters) {
    const place = character.place ?? Infinity
    bands
      .find(({ to }) => place <= (to ?? Infinity))!
      .characters.push(character)
  }
  return bands
    .filter((band) => band.characters.length)
    .map((band) => {
      const known = band.characters.filter(({ isKnown }) => isKnown).length
      return {
        ...band,
        size: band.to ? band.to - band.from + 1 : band.characters.length,
        known,
        learning: band.characters.length - known,
      }
    })
}

/** How many of the usual readings the user knows. */
export const countReadings = ({
  readings,
  others,
}: {
  readings: { isKnown: boolean }[]
  others: unknown[]
}) => ({
  known: readings.filter(({ isKnown }) => isKnown).length,
  total: readings.length + others.length,
})
