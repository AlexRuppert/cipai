import type { Gap } from './practice'

/** A sentence that AI wrote with the words of the user, for a grammar point. */
export interface OwnSentence {
  /** The id of the point. */
  point: string
  /** With pinyin and parts, as in `GrammarPoint.marked`. */
  marked: string
  en: string
  gap?: Omit<Gap, 'zh'>
}

export type SavedSentence = OwnSentence & { id: number }

/** For each point. The user deletes some to make room, because they were paid for. */
export const MAX_OWN_SENTENCES = 10
/** How many the button on a point asks for. */
export const SENTENCES_AT_ONCE = 3
/** Words that the user has not learned yet, in one sentence. */
export const MAX_NEW_WORDS = 1

export const OWN_SENTENCE_LIMITS = { marked: 600, en: 200, word: 40 }

export const roomFor = (point: string, saved: readonly OwnSentence[]) =>
  Math.max(0, MAX_OWN_SENTENCES - saved.filter((s) => s.point === point).length)
