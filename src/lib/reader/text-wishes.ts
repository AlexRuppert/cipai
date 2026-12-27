/** How the user wants a text that AI writes. Kept with the account. */
export const TextKinds = ['story', 'dialogue', 'message', 'facts'] as const
export type TextKind = (typeof TextKinds)[number]

/** Which of the words being learned come into a text. */
export const WordSources = ['shaky', 'forgotten', 'recent', 'tags'] as const
export type WordSource = (typeof WordSources)[number]

export interface TextWishes {
  /** In characters; AI only gets near it. */
  length: number
  /** How many words that are being learned it should have. */
  learning: number
  /** How many words that are not in the library yet. */
  newWords: number
  source: WordSource
  /** For the source "tags": words with any of them. */
  tagIds: number[]
  kind: TextKind
}

export const TEXT_LENGTHS = [80, 150, 300]
export const LEARNING_COUNTS = [0, 3, 5, 10]
export const NEW_WORD_COUNTS = [0, 2, 4, 6]

export const MAX_LEARNING_WORDS = Math.max(...LEARNING_COUNTS)
export const MAX_NEW_WORDS = Math.max(...NEW_WORD_COUNTS)
/** With more, a text of 150 characters becomes a list of examples. */
export const MAX_GRAMMAR_POINTS = 3
export const MAX_WISHED_TAGS = 50
export const MAX_TOPIC_LENGTH = 60

/** With fewer known words, hardly any text would be readable. */
export const MIN_KNOWN_WORDS = 30

/**
 * Of about 100 words, 10 are then being learned and 4 are new, because each comes twice.
 * From about 95% known on, a text can be read without help.
 */
export const DEFAULT_TEXT_WISHES: Readonly<TextWishes> = {
  length: 150,
  learning: 5,
  newWords: 2,
  source: 'shaky',
  tagIds: [],
  kind: 'story',
}

export const KIND_LABELS: Record<TextKind, string> = {
  story: 'Story',
  dialogue: 'Dialogue',
  message: 'Message',
  facts: 'Facts',
}

export const SOURCE_LABELS: Record<WordSource, string> = {
  shaky: 'Least known',
  forgotten: 'Often forgotten',
  recent: 'Last reviewed',
  tags: 'With tags',
}

/** Suggestions for the topic, which the user can also type. */
export const TOPICS = [
  'Food',
  'Travel',
  'Work',
  'Family',
  'Weather',
  'A funny mishap',
]
