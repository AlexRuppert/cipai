import { isText } from '@/lib/llm/checks'

/** What AI says about a word, saved with the entry for everyone. */
export interface Explanation {
  usage: string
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
}

/** Without empty parts. */
export function cleanExplanation(explanation: Explanation): Explanation {
  const { usage, similar } = explanation
  const words = (similar ?? []).filter(
    (word) => isText(word.charText) && isText(word.difference),
  )
  return {
    usage: usage.trim(),
    ...(words.length > 0 && {
      similar: words.slice(0, EXPLANATION_LIMITS.similar),
    }),
  }
}
