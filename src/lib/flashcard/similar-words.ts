interface Word {
  charText: string
  pinyinText: string
}

const letters = (pinyin: string) =>
  pinyin.toLowerCase().replaceAll(/[^\p{L}]/gu, '')

/** How easily two words are mixed up, the smaller the easier; null if they are not. */
function likeness(a: Word, b: Word): number | null {
  const aChars = [...a.charText]
  const bChars = [...b.charText]
  if (aChars.length !== bChars.length) return null
  // the same Hanzi with another reading
  if (a.charText === b.charText) return a.pinyinText === b.pinyinText ? null : 0
  if (letters(a.pinyinText) === letters(b.pinyinText)) return 1
  const different = aChars.filter((char, i) => char !== bChars[i]).length
  return aChars.length > 1 && different === 1 ? 2 : null
}

/**
 * Words that look or sound nearly the same: other tones, such as 买 and 卖, or one other
 * character, such as 认识 and 认真.
 */
export function findSimilar<T extends Word>(
  word: Word,
  others: T[],
  limit = 2,
): T[] {
  return others
    .flatMap((other) => {
      const rank = likeness(word, other)
      return rank === null ? [] : [{ other, rank }]
    })
    .toSorted((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ other }) => other)
}
