import {
  isSameReading,
  readingsIn,
  type Word,
} from '../suggestions/shared-characters'

export interface OwnWord extends Word {
  id: number
  /** Can be read, as in the reader. */
  isKnown: boolean
  /** Answered at least once, or marked as known. */
  isReviewed: boolean
}

export interface OwnReading {
  pinyin: string
  isKnown: boolean
  /** Some of the user's words that have it, the best known first. */
  wordIds: number[]
}

export interface OwnCharacter {
  char: string
  /** One known reading is enough. */
  isKnown: boolean
  isReviewed: boolean
  /** Known ones first. */
  readings: OwnReading[]
}

const WORDS_PER_READING = 4
/** Longer entries are sentences, which explain a character less clearly than a word. */
const MAX_WORD_LENGTH = 4

const isNeutral = (pinyin: string) => pinyin.endsWith('5')

/** The characters of the user's words, which come with the best known first. */
export function collectOwn(words: OwnWord[]): OwnCharacter[] {
  const characters = new Map<string, OwnCharacter>()
  const wordsFirst = words.toSorted(
    (a, b) =>
      Number(b.isKnown) - Number(a.isKnown) ||
      Number(a.charText.length > MAX_WORD_LENGTH) -
        Number(b.charText.length > MAX_WORD_LENGTH),
  )
  for (const word of wordsFirst) {
    for (const { char, pinyin } of readingsIn(word)) {
      let character = characters.get(char)
      if (!character) {
        character = { char, isKnown: false, isReviewed: false, readings: [] }
        characters.set(char, character)
      }
      character.isKnown ||= word.isKnown
      character.isReviewed ||= word.isReviewed
      let reading = character.readings.find((r) =>
        isSameReading(r.pinyin, pinyin),
      )
      if (!reading) {
        reading = { pinyin, isKnown: false, wordIds: [] }
        character.readings.push(reading)
      }
      // 生 is sheng1, although it may be found first in 学生
      if (isNeutral(reading.pinyin)) reading.pinyin = pinyin
      reading.isKnown ||= word.isKnown
      if (
        reading.wordIds.length < WORDS_PER_READING &&
        !reading.wordIds.includes(word.id)
      )
        reading.wordIds.push(word.id)
    }
  }
  return [...characters.values()]
}

/** Where the bands of common characters end. */
export const STEPS = [100, 250, 500, 1000, 1500, 2000, 3000]

/**
 * How many of the most common characters are known. It looks at more of them the more the
 * user knows, so that there is always something left to reach.
 */
export function countCommon(
  common: string[],
  known: ReadonlySet<string>,
): { known: number; of: number } {
  const of = STEPS.find((step) => step > known.size) ?? STEPS.at(-1)!
  const step = common.slice(0, of)
  return {
    known: step.filter((char) => known.has(char)).length,
    of: step.length,
  }
}

/** What says nothing about the character as it is used today. */
const MINOR =
  /^\(?(surname|see|see also|(old|unofficial|erroneous|archaic|japanese|\w+)?\s?variant of|used in|abbr\.|same as|\(archaic\)|\(old\)|\(name\))\b/i
const MAX_DEFINITIONS = 3

/** The first meanings, without what only refers to another entry if there are others. */
export function mainDefinitions(definitions: string[]): string[] {
  const main = definitions.filter((text) => !MINOR.test(text))
  return (main.length ? main : definitions).slice(0, MAX_DEFINITIONS)
}
