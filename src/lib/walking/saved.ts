// What this device keeps between two walks, and the words that were marked as hard.
import {
  NO_CHOICES,
  parseChoices,
  without,
  type WithAnswers,
} from '../training/choices'
import {
  HARD_KEY,
  hardKey,
  ROUND_SIZES,
  WORD_KINDS,
  type RoundSize,
  type WordKind,
} from './words'

export const SOURCES = ['words', 'text'] as const

export interface SavedWalk {
  source: (typeof SOURCES)[number]
  kind: WordKind
  size: RoundSize
  /** The ids of the round before, which come last in the next one. */
  last: number[]
  textId: number | null
  /** Where the sentence starts that comes next, by the id of the text. */
  places: Record<number, number>
}
export const NO_WALK: SavedWalk = {
  source: 'words',
  kind: 'mixed',
  size: 10,
  last: [],
  textId: null,
  places: {},
}

const isNumber = (value: unknown): value is number => typeof value === 'number'

/** Whatever was stored, the result is usable. */
export function parseWalk(stored: string | null): SavedWalk {
  try {
    const saved: Partial<Record<keyof SavedWalk, unknown>> | null = JSON.parse(
      stored ?? 'null',
    )
    const places = Object.entries(saved?.places ?? {}).filter(
      (entry): entry is [string, number] =>
        /^\d+$/.test(entry[0]) && isNumber(entry[1]),
    )
    return {
      source: SOURCES.find((source) => source === saved?.source) ?? 'words',
      kind: WORD_KINDS.find((kind) => kind === saved?.kind) ?? NO_WALK.kind,
      size: ROUND_SIZES.find((size) => size === saved?.size) ?? NO_WALK.size,
      last: Array.isArray(saved?.last) ? saved.last.filter(isNumber) : [],
      textId: isNumber(saved?.textId) ? saved.textId : null,
      places: Object.fromEntries(places),
    }
  } catch {
    return NO_WALK
  }
}

/** Texts can be deleted, and nobody is in the middle of many. */
const MAX_PLACES = 30

/** Remembers the sentence that comes next. Null once the text was heard to its end. */
export function withPlace(
  walk: SavedWalk,
  textId: number,
  start: number | null,
): SavedWalk {
  const { [textId]: _, ...others } = walk.places
  const ids = Object.keys(others).map(Number)
  if (start !== null && ids.length >= MAX_PLACES) delete others[ids[0]!]
  return {
    ...walk,
    places: start === null ? others : { ...others, [textId]: start },
  }
}

/** Marked words are kept as items of a training that the user wants soon; it has no answers. */
export type HardWords = WithAnswers
const isHardKey = (key: string) => new RegExp(HARD_KEY).test(key)

export function parseHardWords(stored: string | null): HardWords {
  let soon: string[] = []
  try {
    soon = parseChoices(JSON.parse(stored ?? 'null')).soon.filter(isHardKey)
  } catch {
    // nothing readable was stored
  }
  return { ...NO_CHOICES, answers: {}, soon }
}

/** Unchanged if it is marked already, or if the account could not keep it. */
export function markHard(
  hard: HardWords,
  word: Parameters<typeof hardKey>[0],
): HardWords {
  const key = hardKey(word)
  return hard.soon.includes(key) || !isHardKey(key)
    ? hard
    : { ...hard, soon: [...hard.soon, key] }
}

export const unmarkHard = (hard: HardWords, key: string): HardWords => ({
  ...hard,
  soon: without(hard.soon, key),
})
