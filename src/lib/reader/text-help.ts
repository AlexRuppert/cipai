import type { SentenceExplanation } from './sentence-explanation'

/** What AI says about a word of a text, only for words that the user may not know. */
export interface WordHelp {
  /** As in the text. */
  word: string
  /** Without it, the text cannot be understood. */
  isKey?: boolean
  /** The meaning in this text. */
  here?: string
  /** What its characters mean, such as "fire + vehicle". */
  literal?: string
  /** How it is used: "对…感兴趣 be interested in …". */
  frame?: string
  /** A word that is easily confused with it. */
  versus?: { word: string; difference: string }
}

/**
 * What AI says about a text besides its sentences. Stored as JSON with the text, so that more kinds of
 * help need no migration, only optional fields here and in the schema.
 */
export interface TextHelp {
  words: WordHelp[]
  names?: { name: string; who: string }[]
}

export interface ExplainedSentence {
  sentence: string
  explanation: SentenceExplanation
}

/** What one answer of AI has about a text or a part of it. */
export interface HelpBlock {
  help: TextHelp
  explanations: ExplainedSentence[]
}

/** For a whole text; one that is made of single words has about this many. */
export const HELP_LIMITS = { words: 2500, names: 300, explanations: 2500 }

const byKey = <T>(items: T[], keyOf: (item: T) => string) => [
  ...new Map(items.map((item) => [keyOf(item), item])).values(),
]

const toHelp = (
  words: WordHelp[],
  names: NonNullable<TextHelp['names']>,
): TextHelp => ({
  words: words.slice(0, HELP_LIMITS.words),
  ...(names.length > 0 && { names: names.slice(0, HELP_LIMITS.names) }),
})

/** With the help for another part of the text, or newer help for the same words. */
export const mergeHelp = (
  before: TextHelp | null | undefined,
  { words, names = [] }: TextHelp,
): TextHelp =>
  toHelp(
    byKey([...(before?.words ?? []), ...words], ({ word }) => word),
    byKey([...(before?.names ?? []), ...names], ({ name }) => name),
  )

/** Without what is no longer in the text. */
export const fitHelp = (
  { words, names = [] }: TextHelp,
  content: string,
): TextHelp =>
  toHelp(
    words.filter(({ word }) => content.includes(word)),
    names.filter(({ name }) => content.includes(name)),
  )

/** About three times as many characters as fit the screen: a request takes a few seconds. */
const BLOCK_LENGTH = 700
export const BLOCKS_AT_ONCE = 3

/** Sentences for one request each, so that a long text is not cut off. */
export function toBlocks(sentences: string[]): string[][] {
  const blocks: string[][] = []
  let length = BLOCK_LENGTH
  for (const sentence of sentences) {
    if (length + sentence.length > BLOCK_LENGTH) {
      blocks.push([])
      length = 0
    }
    blocks.at(-1)!.push(sentence)
    length += sentence.length
  }
  return blocks
}

/** How many words of each block are key words, so that a whole text has five to ten. */
export const keyWordsPerBlock = (sentences: string[], blocks: number) => {
  const length = sentences.join('').length
  const wanted = Math.min(10, Math.max(3, Math.round(length / 40)))
  return Math.max(1, Math.round(wanted / blocks))
}

/** Whether the dictionary says the same, so that it need not be shown again. */
export const isUsualMeaning = (
  meaning: string | undefined,
  definitions: string[],
) => {
  const words = (text: string) =>
    ` ${text
      .toLowerCase()
      .replaceAll(/[^a-z]+/g, ' ')
      .trim()} `
  return (
    !!meaning &&
    definitions.some((definition) => words(definition).includes(words(meaning)))
  )
}
