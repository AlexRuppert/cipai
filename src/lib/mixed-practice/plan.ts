import { shuffle } from '../training/certainty'
import type { MixedQuestion } from './round'

/**
 * Missing word, one of two similar words, "What am I?", a word that does not belong, a
 * sentence to hear and build, the reply that fits, and a story with a question.
 */
export type QuestionKind =
  'gap' | 'duel' | 'riddle' | 'odd' | 'listen' | 'reply' | 'mystery'

export const WORDS_IN_ROUND = 4
/** A round with fewer usable questions is not worth it. */
export const minQuestions = (planned: readonly PlannedQuestion[]) =>
  planned.length > 5 ? 4 : 3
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
  /** From a saved sentence, so that AI need not write it. */
  ready?: MixedQuestion
}

// Neither a kind nor a word follows itself. The numbers are places in the list of words.
type Slot = [QuestionKind, number]
const WITH_DUEL: Slot[] = [
  ['gap', 1],
  ['duel', 0],
  ['reply', 2],
  ['odd', 3],
  ['listen', 1],
  ['duel', -1],
  ['riddle', 2],
  ['gap', 3],
  ['mystery', 0],
]
const WITHOUT_DUEL: Slot[] = [
  ['gap', 0],
  ['riddle', 1],
  ['reply', 2],
  ['odd', 3],
  ['listen', 0],
  ['gap', 1],
  ['odd', 2],
  ['riddle', 3],
  ['mystery', 0],
]
const SHORT_WITH_DUEL: Slot[] = [
  ['listen', 1],
  ['duel', 0],
  ['reply', 2],
  ['odd', 3],
  ['mystery', 0],
]
const SHORT_WITHOUT_DUEL: Slot[] = [
  ['gap', 0],
  ['listen', 1],
  ['reply', 2],
  ['odd', 3],
  ['mystery', 0],
]

/** Can ask about every word, any number of times. */
const FILLERS: QuestionKind[] = ['gap', 'riddle', 'reply', 'odd', 'listen']

/**
 * Replaces the kinds that are not allowed: by one that the word does not have yet, then one that
 * differs from its neighbors, then the rarest.
 */
function replaceKinds(slots: Slot[], allowed: QuestionKind[]): Slot[] {
  const fillers = FILLERS.filter((kind) => allowed.includes(kind))
  const result = [...slots]
  slots.forEach(([planned, word], index) => {
    if (allowed.includes(planned)) return
    const used = result.filter(
      ([kind], i) => i < index || allowed.includes(kind),
    )
    const cost = (kind: QuestionKind) =>
      100 * used.filter((slot) => slot[0] === kind && slot[1] === word).length +
      10 *
        [result[index - 1], result[index + 1]].filter(
          (slot) => slot?.[0] === kind,
        ).length +
      used.filter((slot) => slot[0] === kind).length
    const [best] = fillers.toSorted((a, b) => cost(a) - cost(b))
    result[index] = [best ?? 'riddle', word]
  })
  return result
}

interface RoundOptions {
  /** Without a Chinese voice, there is a riddle instead of a sentence to hear. */
  canHear?: boolean
  formats?: readonly QuestionKind[]
  isShort?: boolean
}

/**
 * Asks about each word in two formats, or in one in a short round. With a similar word, the first
 * word and that one have a duel instead. A story about the first word ends the round.
 */
export function planRound(
  words: readonly PlannedWord[],
  similar?: PlannedWord,
  {
    canHear = true,
    formats = [...FILLERS, 'duel', 'mystery'],
    isShort = false,
  }: RoundOptions = {},
): PlannedQuestion[] {
  if (words.length < WORDS_IN_ROUND) return []
  const hasDuel = !!similar && formats.includes('duel')
  const slots = isShort
    ? hasDuel
      ? SHORT_WITH_DUEL
      : SHORT_WITHOUT_DUEL
    : hasDuel
      ? WITH_DUEL
      : WITHOUT_DUEL
  const allowed = formats.filter((kind) => kind !== 'listen' || canHear)
  const heard = slots.map(([kind, word]): Slot => [
    kind === 'listen' && !canHear && formats.includes(kind) ? 'riddle' : kind,
    word,
  ])
  return replaceKinds(heard, allowed).map(([kind, index]) => {
    if (kind !== 'duel' || !similar) return { kind, word: words[index]! }
    return index < 0
      ? { kind, word: similar, other: words[0]! }
      : { kind, word: words[0]!, other: similar }
  })
}
