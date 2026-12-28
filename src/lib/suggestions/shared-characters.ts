import { tokenizeChinese } from '../dictionary/pinyin'

export interface Word {
  charText: string
  pinyinText: string
}

/** 儿 at the end of a word is only an "r": 一点儿 is yi4 dian3 r5. */
const syllable = (pinyin: string) => pinyin.replace(/^r(?=\d)/, 'er')
const letters = (pinyin: string) => syllable(pinyin).slice(0, -1)
const tone = (pinyin: string) => pinyin.slice(-1)

/**
 * Whether two syllables are the same reading of a character. The neutral tone fits every
 * other: 生 is sheng1 in 生日 and sheng5 in 学生.
 */
export function isSameReading(a: string, b: string): boolean {
  if (a === b) return true
  if (letters(a) !== letters(b)) return false
  return tone(a) === tone(b) || tone(a) === '5' || tone(b) === '5'
}

/** The characters of a word with their readings; punctuation is left out. */
export const readingsIn = ({ charText, pinyinText }: Word) =>
  tokenizeChinese(charText, pinyinText).flatMap(({ char, pinyin }) =>
    pinyin ? [{ char, pinyin }] : [],
  )

/** The entry with this reading, preferably with the same tone. */
export const findReading = <T extends { pinyin: string }>(
  entries: T[],
  pinyin: string,
): T | undefined =>
  entries.find((entry) => entry.pinyin === pinyin) ??
  entries.find((entry) => isSameReading(entry.pinyin, pinyin))

export const hasReading = (word: Word, char: string, pinyin: string) =>
  readingsIn(word).some(
    (r) => r.char === char && isSameReading(r.pinyin, pinyin),
  )

/** For each character its readings, each with the first word that has it. */
export type KnownCharacters = Map<string, { pinyin: string; word: string }[]>

/** Longer entries are sentences, which explain a character less clearly than a word. */
const MAX_WORD_LENGTH = 4

/** `words` come with the best known first, as these explain the others. */
export function collectCharacters(words: Word[]): KnownCharacters {
  const known: KnownCharacters = new Map()
  for (const word of words) {
    for (const { char, pinyin } of readingsIn(word)) {
      const readings = known.get(char) ?? []
      known.set(char, readings)
      const same = readings.find((r) => r.pinyin === pinyin)
      if (!same) readings.push({ pinyin, word: word.charText })
      else if (
        same.word.length > MAX_WORD_LENGTH &&
        word.charText.length < same.word.length
      )
        same.word = word.charText
    }
  }
  return known
}
