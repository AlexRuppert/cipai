import type { ComparedWord } from './parseComparison'

export const MAX_COMPARED = 4

const idOf = ({ charText, pinyinText }: ComparedWord) =>
  `${charText}-${pinyinText}`

/** The same for the same words in any order. */
export const comparisonKey = (words: ComparedWord[]) =>
  words.map(idOf).toSorted().join(' ')

export const isSelected = (words: ComparedWord[], word: ComparedWord) =>
  words.some((other) => idOf(other) === idOf(word))

/** Adds or removes the word. Null if there are too many already. */
export function toggleWord(
  words: ComparedWord[],
  { charText, pinyinText }: ComparedWord,
): ComparedWord[] | null {
  const word = { charText, pinyinText }
  if (isSelected(words, word))
    return words.filter((other) => idOf(other) !== idOf(word))
  return words.length < MAX_COMPARED ? [...words, word] : null
}
