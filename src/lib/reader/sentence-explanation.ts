/**
 * What AI says about a sentence. For one of a text, it belongs to the user of the text; for the
 * example of an entry, it is shared.
 */
export interface SentenceExplanation {
  translation: string
  /**
   * The sentence in units of meaning, in its order; punctuation or a word can be missing between
   * them. Explanations from before 2026-12-28 have none.
   */
  parts?: SentencePart[]
  /** Only what is worth knowing, never what everyone knows. */
  grammar?: {
    pattern: string
    explanation: string
    /** Its id in the grammar catalogue, if it is there. */
    point?: string
    /** The words of the sentence that make up the pattern. Missing before 2026-12-30. */
    at?: string[]
  }[]
  /** Only those with more to say than `parts` does, written as in the sentence. */
  words?: { word: string; meaning: string }[]
  /** Who is meant or how it sounds, only if that is not obvious. */
  note?: string
  /** A hard sentence in easier Chinese. */
  simple?: string
  /** Words with several readings and which one it is here, in the order of the sentence. */
  readings?: { word: string; pinyin: string }[]
}

/** One or a few words, such as 放在桌子上. */
export interface SentencePart {
  text: string
  /** Here, not in general. */
  meaning: string
}

/** Names its sentence, because the example of an entry can be corrected later. */
export interface ExampleExplanation extends SentenceExplanation {
  sentence: string
}

export const SENTENCE_LIMITS = {
  /** A longer one is a text without punctuation. */
  sentence: 300,
  text: 2000,
  point: 50,
  parts: 100,
  grammar: 2,
  words: 3,
  readings: 20,
  places: 6,
}

export const canExplain = (sentence: string) =>
  sentence.length <= SENTENCE_LIMITS.sentence
