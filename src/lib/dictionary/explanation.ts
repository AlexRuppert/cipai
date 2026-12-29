import { isText } from '@/lib/llm/checks'

/** What AI says about a word, saved with the entry for everyone. */
export interface Explanation {
  usage: string
  /** Those of its meanings to learn first; see `meanings.ts`. */
  mainMeanings?: string[]
  similar?: SimilarWord[]
}
export interface SimilarWord {
  charText: string
  pinyinText: string
  difference: string
}

export const EXPLANATION_LIMITS = {
  text: 1000,
  word: 50,
  pinyin: 300,
  similar: 2,
  mainMeanings: 3,
}

/** Without empty parts. */
export function cleanExplanation(explanation: Explanation): Explanation {
  const { usage, similar, mainMeanings } = explanation
  const words = (similar ?? []).filter(
    (word) => isText(word.charText) && isText(word.difference),
  )
  const main = [...new Set(mainMeanings)].slice(
    0,
    EXPLANATION_LIMITS.mainMeanings,
  )
  return {
    usage: usage.trim(),
    ...(main.length > 0 && { mainMeanings: main }),
    ...(words.length > 0 && {
      similar: words.slice(0, EXPLANATION_LIMITS.similar),
    }),
  }
}
