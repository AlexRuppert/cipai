declare module 'pinyin-tone-tool' {
  /**
   * Mapping of base vowel characters to their four tone-marked forms.
   * Keys include lower and upper case vowels as well as 'ü' and 'Ü'.
   */
  export const toneMarkTable: Record<string, string[]>

  /**
   * Set of vowel characters (including tone-marked variants) used for detection.
   */
  export const vowelSet: Set<string>

  /**
   * String containing all consonant letters (lowercase) used in Pinyin.
   */
  export const consonants: string

  /**
   * String containing all vowel characters (including tone-marked and 'ü') used in Pinyin.
   */
  export const vowels: string

  /**
   * Strips tone marks from a text and lowercases all letters.
   * @param text - Input string possibly containing tone-marked vowels.
   * @returns Text with tone marks removed and all characters lowercased.
   */
  export function stripTonesAndLowercase(text: string): string

  /**
   * Finds syllable boundaries in a Pinyin string based on orthographic rules.
   * @param text - Input Pinyin string (may contain tone marks).
   * @returns Array of syllable boundary objects with start and end indices.
   */
  export function findSyllableBoundaries(
    text: string,
  ): Array<{ start: number; end: number }>

  /**
   * Determines whether a given word is likely not valid Pinyin.
   * @param word - A string to check.
   * @returns `true` if the word does not conform to Pinyin syllable patterns.
   */
  export function isNonPinyinWord(word: string): boolean

  /**
   * Converts a Pinyin string with tone numbers (1-5) to tone marks.
   * @param inputText - Pinyin text containing tone numbers (e.g., "ni3").
   * @param options - Optional settings.
   * @param options.apostrophes - Whether to insert apostrophes between syllables when needed (default: true).
   * @returns The converted string with tone marks (e.g., "nǐ").
   */
  export function toToneMarks(
    inputText: string,
    options?: { apostrophes?: boolean },
  ): string

  /**
   * Converts a Pinyin string with tone marks to tone numbers (1-5).
   * @param text - Pinyin text containing tone marks (e.g., "nǐ").
   * @param options - Optional settings.
   * @param options.erhuaTone - Placement of tone number for erhua syllables.
   *                            'after-r' places tone after 'r' (e.g., "huar2"),
   *                            any other value places it before 'r' (e.g., "hua2r").
   *                            Default: 'after-r'.
   * @param options.preserveApostrophes - Whether to keep apostrophes in the output (default: false).
   * @param options.showNeutralTone - Whether to include tone number 5 for neutral tones (default: true).
   * @returns The converted string with tone numbers (e.g., "ni3").
   */
  export function toToneNumbers(
    text: string,
    options?: {
      erhuaTone?: 'after-r' | 'before-r' | string
      preserveApostrophes?: boolean
      showNeutralTone?: boolean
    },
  ): string
}
