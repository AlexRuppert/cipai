/** How the meaning of a character runs through words, by AI and saved for everyone. */
export interface WordFamily {
  meaning: string
  words: FamilyWord[]
}
export interface FamilyWord {
  charText: string
  pinyinText: string
  /** Word for word, such as "electric brain" for 电脑. */
  literal: string
}

export const FAMILY_LIMITS = {
  text: 200,
  word: 10,
  pinyin: 60,
  minWords: 2,
  maxWords: 4,
}
