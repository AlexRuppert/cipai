import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import type { Range } from '@/lib/reader/sentences'
import { CHINESE } from './grammar'
import type { StateOfPoints } from './states'

type Pattern = NonNullable<SentenceExplanation['grammar']>[number]

/** The places of these words, each after the one before if possible. */
function find(sentence: string, words: string[]): Range[] {
  let end = 0
  return words.flatMap((word): Range[] => {
    const after = sentence.indexOf(word, end)
    const from = after < 0 ? sentence.indexOf(word) : after
    if (from < 0) return []
    end = from + word.length
    return [[from, end]]
  })
}

/** Of "快要/就要/快 + verb + 了", the first word of each place that the sentence has. */
const wordsOfPattern = (pattern: string, sentence: string) =>
  pattern
    .split(/[+,…]/)
    .flatMap(
      (part) =>
        (part.match(CHINESE) ?? []).find((word) => sentence.includes(word)) ??
        [],
    )

/** The words of a sentence that make up a pattern: as AI says, or else those that the pattern names. */
export const placesOf = (
  sentence: string,
  { pattern, at }: Pick<Pattern, 'pattern' | 'at'>,
): Range[] => find(sentence, at ?? wordsOfPattern(pattern, sentence))

/** A pattern outside the catalogue cannot be learned or known, so it stays new. Known ones have no mark. */
export function markOf(
  point: string | undefined,
  states: StateOfPoints | null,
  { learning, new: isNewShown }: { learning: boolean; new: boolean },
): 'learning' | 'new' | undefined {
  const state = (point && states?.[point]) || 'new'
  if (state === 'learning') return learning ? state : undefined
  return state === 'new' && isNewShown ? state : undefined
}

/** Around the words of a pattern. The colors behind and below them say how well a word is known. */
export const PATTERN_MARKS = {
  learning: 'outline-2 outline-primary-400',
  new: 'outline-1 outline-dashed outline-primary-300/80',
}
