import { removePinyinToneMarks } from './pinyin'

/**
 * Which reading a newer edition of the dictionary has for a word whose own is gone: the only
 * one with the same syllables, such as bao3bao5 for bao3bao3, or else its only one.
 * Undefined if that is not clear.
 */
export function newReadingOf(
  { charText, pinyinText }: { charText: string; pinyinText: string },
  readings: string[],
): string | undefined {
  const syllables = removePinyinToneMarks(pinyinText)
  const same = readings.filter(
    (reading) => removePinyinToneMarks(reading) === syllables,
  )
  // the readings of a single character can have nothing in common
  const possible = same.length || [...charText].length < 2 ? same : readings
  return possible.length === 1 ? possible[0] : undefined
}
