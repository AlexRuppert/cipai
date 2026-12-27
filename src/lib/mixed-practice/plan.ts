import { shuffle } from '../training/certainty'

/** Missing word, one of two similar words, "What am I?", and a word that does not belong. */
export type QuestionKind = 'gap' | 'duel' | 'riddle' | 'odd'

export const WORDS_IN_ROUND = 4
/** A round with fewer usable questions is not worth it. */
export const MIN_QUESTIONS = 4
export const SAVED_ROUNDS = 5

/** So that the sentences of a round belong together, and rounds differ. */
export const THEMES = [
  'A bad day at the airport',
  'A dinner that goes wrong',
  'The first day at a new job',
  'A cat that does what it wants',
  'Moving into a new apartment',
  'A rainy weekend',
  'Lost in a big city',
  'A birthday surprise',
  'Too much shopping',
  'A strange neighbor',
  'Late for everything',
  'A trip to the mountains',
  'At the doctor',
  'Grandma visits',
  'A phone that breaks',
  'Learning to cook',
]

export const pickTheme = (
  recent: readonly string[],
  random: () => number = Math.random,
): string => {
  const fresh = THEMES.filter((theme) => !recent.includes(theme))
  return shuffle(fresh.length ? fresh : THEMES, random)[0]!
}

export interface PlannedWord {
  word: string
  pinyin: string
  meaning: string
}

export interface PlannedQuestion {
  kind: QuestionKind
  word: PlannedWord
  /** Of a duel: the word that does not fit. */
  other?: PlannedWord
}

// Neither a kind nor a word follows itself. The numbers are places in the list of words.
const WITH_DUEL: [QuestionKind, number][] = [
  ['gap', 1],
  ['duel', 0],
  ['riddle', 2],
  ['odd', 3],
  ['riddle', 1],
  ['duel', -1],
  ['odd', 2],
  ['gap', 3],
]
const WITHOUT_DUEL: [QuestionKind, number][] = [
  ['gap', 0],
  ['riddle', 1],
  ['odd', 2],
  ['gap', 3],
  ['odd', 0],
  ['gap', 1],
  ['riddle', 2],
  ['odd', 3],
]

/**
 * Asks about each word in two formats. With a similar word, the first word and that one
 * have a duel each instead.
 */
export function planRound(
  words: readonly PlannedWord[],
  similar?: PlannedWord,
): PlannedQuestion[] {
  if (words.length < WORDS_IN_ROUND) return []
  if (!similar)
    return WITHOUT_DUEL.map(([kind, index]) => ({ kind, word: words[index]! }))
  return WITH_DUEL.map(([kind, index]) =>
    kind === 'duel'
      ? index < 0
        ? { kind, word: similar, other: words[0]! }
        : { kind, word: words[0]!, other: similar }
      : { kind, word: words[index]! },
  )
}
