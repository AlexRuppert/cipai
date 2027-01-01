import { shuffle } from '../training/certainty'

/** How many words a round can have. */
export const ROUND_SIZES = [10, 20, 30, 40] as const
export type RoundSize = (typeof ROUND_SIZES)[number]
export const MAX_ROUND = 40

/** So long after the last answer, a word was learned recently. */
export const RECENT_DAYS = 14

/** Which words the user wants to hear. */
export const WORD_KINDS = ['mixed', 'recent', 'hard', 'problems'] as const
export type WordKind = (typeof WORD_KINDS)[number]

/** Why a word is in a round: marked on a walk, often forgotten, due, learned recently, or to fill it up. */
export const WORD_REASONS = [
  'hard',
  'forgotten',
  'due',
  'recent',
  'other',
] as const
export type WordReason = (typeof WORD_REASONS)[number]

/** What `hardKey` gives. */
export const HARD_KEY = '^[^|/]{1,60}\\|[^|/]{1,200}$'
/** How the account keeps a word that was marked as hard. */
export const hardKey = (word: { charText: string; pinyinText: string }) =>
  `${word.charText}|${word.pinyinText}`

export interface Candidate {
  phraseId: number
  /** The user marked it on a walk. */
  isHard: boolean
  /** Often forgotten, and still not known well. */
  isForgotten: boolean
  isDue: boolean
  isRecent: boolean
}

function reasonOf(word: Candidate): WordReason {
  if (word.isHard) return 'hard'
  if (word.isForgotten) return 'forgotten'
  if (word.isDue) return 'due'
  return word.isRecent ? 'recent' : 'other'
}

/** One of each in turn, as long as both have some. */
function inTurn<T>(a: T[], b: T[]): T[] {
  const both = Math.min(a.length, b.length)
  return [
    ...a.slice(0, both).flatMap((item, i) => [item, b[i]!]),
    ...a.slice(both),
    ...b.slice(both),
  ]
}

const IS_WANTED: Record<
  Exclude<WordKind, 'mixed'>,
  (word: Candidate) => boolean
> = {
  recent: ({ isRecent }) => isRecent,
  hard: ({ isHard }) => isHard,
  problems: ({ isHard, isForgotten }) => isHard || isForgotten,
}

/**
 * All words of a kind in the order in which a round takes them, with those of the round before last. Mixed has
 * every second word from those that the user has problems with, then those that are due or were learned
 * recently, and the others in their own order.
 */
export function arrangeWords<T extends Candidate>(
  words: T[],
  kind: WordKind,
  last: ReadonlySet<number>,
): (T & { reason: WordReason })[] {
  const arrange = (some: T[]) => {
    const found = some.map((word) => ({ ...word, reason: reasonOf(word) }))
    if (kind !== 'mixed') return shuffle(found.filter(IS_WANTED[kind]))
    const isProblem = IS_WANTED.problems
    const isNext = (word: T) =>
      !isProblem(word) && (word.isDue || word.isRecent)
    return [
      ...inTurn(
        shuffle(found.filter(isProblem)),
        shuffle(found.filter(isNext)),
      ),
      ...found.filter((word) => !isProblem(word) && !isNext(word)),
    ]
  }
  return [
    ...arrange(words.filter(({ phraseId }) => !last.has(phraseId))),
    ...arrange(words.filter(({ phraseId }) => last.has(phraseId))),
  ]
}
