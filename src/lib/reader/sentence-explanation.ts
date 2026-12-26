/**
 * What AI says about a sentence. For one of a text, it belongs to the user of the text; for the
 * example of an entry, it is shared.
 */
export interface SentenceExplanation {
  translation: string
  /** Only what makes the sentence hard. */
  grammar?: { pattern: string; explanation: string }[]
  /** Only what is used in an unusual sense, written as in the sentence. */
  words?: { word: string; meaning: string }[]
}

/** Names its sentence, because the example of an entry can be corrected later. */
export interface ExampleExplanation extends SentenceExplanation {
  sentence: string
}

export const SENTENCE_LIMITS = {
  /** A longer one is a text without punctuation. */
  sentence: 300,
  text: 2000,
  grammar: 2,
  words: 3,
}

export const canExplain = (sentence: string) =>
  sentence.length <= SENTENCE_LIMITS.sentence
