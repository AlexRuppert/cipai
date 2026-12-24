import {
  isSameReading,
  readingsIn,
  type KnownCharacters,
  type Word,
} from '../suggestions/shared-characters'

/** A character that the user knows, but not as it is read here. */
export interface OtherReading {
  char: string
  /** Its reading in the word that was asked about. */
  here: string
  known: string
  /** From which the user knows that reading. */
  word: string
}

/** Which characters of a word the user knows with another reading only. */
export function findOtherReadings(
  word: Word,
  characters: KnownCharacters,
): OtherReading[] {
  const found = new Map<string, OtherReading>()
  for (const { char, pinyin } of readingsIn(word)) {
    const readings = characters.get(char)
    if (!readings?.length) continue
    if (readings.some((known) => isSameReading(known.pinyin, pinyin))) continue
    const [best] = readings
    found.set(`${char}${pinyin}`, {
      char,
      here: pinyin,
      known: best!.pinyin,
      word: best!.word,
    })
  }
  return [...found.values()]
}
