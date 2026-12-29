import {
  findNewWords,
  statusOf,
  type ReaderWord,
  type WordCount,
} from './reading'
import type { TextHelp, WordHelp } from './text-help'

export interface WordToPrepare<T> extends WordCount<T> {
  help?: WordHelp
}

export interface WordsToPrepare<T> {
  /** New or being learned: without them, the text cannot be understood. */
  key: WordToPrepare<T>[]
  /** The other new words, the most frequent first. */
  other: WordToPrepare<T>[]
  /** The other words being learned, the least known first. */
  weak: WordToPrepare<T>[]
  names: NonNullable<TextHelp['names']>
  /** All that are new, the most useful first. */
  fresh: WordToPrepare<T>[]
  /** Of all words. */
  count: number
}

/** The words that the user does not know well, in the order in which to look at them before reading. */
export function wordsToPrepare<T extends ReaderWord>(
  counts: WordCount<T>[],
  help: TextHelp | null | undefined,
  helpFor: (word: T) => WordHelp | undefined,
): WordsToPrepare<T> {
  const withHelp = (entry: WordCount<T>): WordToPrepare<T> => ({
    ...entry,
    help: helpFor(entry.word),
  })
  const isKey = ({ help }: WordToPrepare<T>) => !!help?.isKey
  const fresh = findNewWords(counts).map(withHelp)
  const learning = counts
    .filter(({ word }) => statusOf(word) === 'learning')
    .toSorted((a, b) => (a.word.level ?? 0) - (b.word.level ?? 0))
    .map(withHelp)
  return {
    key: [...fresh, ...learning].filter(isKey),
    other: fresh.filter((entry) => !isKey(entry)),
    weak: learning.filter((entry) => !isKey(entry)),
    names: help?.names ?? [],
    fresh,
    count: fresh.length + learning.length,
  }
}
