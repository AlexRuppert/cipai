import { mainDefinitions } from '@/lib/characters/overview'
import type { Explanation } from './explanation'

interface Entry {
  definitions?: string[] | null
  explanation?: Explanation | null
}

/** Shown at first, as long as AI has not picked any. */
const SHOWN = 5

/** The meanings that AI picked, without those that were corrected since. */
const picked = ({ definitions, explanation }: Entry): string[] =>
  explanation?.mainMeanings?.filter((text) => definitions?.includes(text)) ?? []

const without = (texts: string[], gone: string[]) =>
  texts.filter((text) => !gone.includes(text))

/** What to show at once, and what only on a tap. */
export function splitMeanings(entry: Entry): {
  first: string[]
  rest: string[]
} {
  const all = entry.definitions ?? []
  const first = picked(entry)
  if (first.length) return { first, rest: without(all, first) }
  // hiding a single one would save nothing
  return all.length > SHOWN + 1
    ? { first: all.slice(0, SHOWN), rest: all.slice(SHOWN) }
    : { first: all, rest: [] }
}

/** All of them, for a line that is cut off somewhere. */
export function mainFirst(entry: Entry): string[] {
  const first = picked(entry)
  return [...first, ...without(entry.definitions ?? [], first)]
}

/** Only the most important ones of a word. */
export function mainMeanings(entry: Entry): string[] {
  const first = picked(entry)
  return first.length ? first : mainDefinitions(entry.definitions ?? [])
}
