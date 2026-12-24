import { toToneMarks, toToneNumbers, isNonPinyinWord } from 'pinyin-tone-tool'

export function convertPinyinToToneNumbers(
  pinyin: string | null,
): string | null {
  if (!pinyin) return null
  return toToneNumbers(pinyin)
}

export function convertPinyinToToneMarks(
  pinyinToneNumbers: string | null,
): string | null {
  if (!pinyinToneNumbers) return null

  // an r at the end of a syllable, as in "zhe4r5", has no vowel and keeps its number
  return toToneMarks(pinyinToneNumbers).replaceAll(/r5/gi, (r5) => r5[0]!)
}

export function removePinyinToneMarks(pinyin: string | null): string | null {
  if (!pinyin) return null
  return normalizePinyin(pinyin).replaceAll(/\d+/g, '')
}

const IS_HANZI_REGEX = /\p{Script=Han}/u

export function isHanzi(char: string): boolean {
  return IS_HANZI_REGEX.test(char)
}
export function tokenizeChinese(textCharacters: string, pinyin: string) {
  const tokens = []

  let pinyinList = pinyin.match(/[a-züv]+[1-5]/gi)
  let pinyinIndex = 0
  for (let i = 0; i < textCharacters.length; i++) {
    const char = textCharacters[i]
    const isHanzi = IS_HANZI_REGEX.test(char)
    let pinyinToneNumbers = null
    if (isHanzi && pinyinList && pinyinIndex < pinyinList.length) {
      pinyinToneNumbers = pinyinList[pinyinIndex]
      pinyinIndex++
    }

    tokens.push({
      char,
      pinyin: pinyinToneNumbers,
    })
  }

  return tokens
}

export function tokenizePinyin(pinyin: string): string[] {
  const pinyinList = pinyin.match(/[a-züv]+[1-5]/gi)
  return pinyinList ?? []
}

export function isPinyin(text: string): boolean {
  const pinyinRegex = /^([a-züv]+[1-5])+$/i
  return pinyinRegex.test(normalizePinyin(text) ?? '')
}

export function isNonPinyin(text: string): boolean {
  return isNonPinyinWord(text)
}

// CC-CEDICT writes ü as "u:", which the conversion would read as u with a neutral tone
const writeUmlautAsV = (pinyin: string) => pinyin.replaceAll(/u:/gi, 'v')

/** One or more syllables as written without tones; loose, to tell pinyin from English. */
const SYLLABLES =
  /^(?:(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ang|eng|ing|ong|uai|uan|ian|iao|ai|ei|ao|ou|an|en|in|un|vn|ia|ie|iu|ua|uo|ui|ve|ue|er|a|o|e|i|u|v)r?)+$/

/** Whether spaces in a query only separate syllables, unlike in "a b" or "to eat". */
const isSpacedPinyin = (query: string) =>
  query
    .trim()
    .split(/\s+/)
    .every((part) => SYLLABLES.test(removePinyinToneMarks(part) ?? ''))

/** The two dots of ü are not a tone mark. */
export const hasToneMarks = (text: string) =>
  /\u0300|\u0301|\u0304|\u030c/.test(text.normalize('NFD'))

/**
 * A search query in the form pinyin is stored in, so every spelling of a syllable finds
 * the same. Without tones, it matches `pinyinTextNoTones`. Empty if the query has
 * spaces and cannot be pinyin, so that English words are not joined.
 */
export function toSearchPinyin(query: string) {
  // a number after a letter, unlike in "1912", or a tone mark
  const hasTones = /[a-zü:][1-5]/i.test(query) || hasToneMarks(query)
  const isJoinable = !/\s/.test(query.trim()) || isSpacedPinyin(query)
  const pinyin = !isJoinable
    ? ''
    : hasTones
      ? normalizePinyin(query)
      : (removePinyinToneMarks(query) ?? '')
  return { pinyin, hasTones }
}

export function normalizePinyin(pinyin: string | undefined): string {
  // some keyboards and texts send a tone mark as a character of its own
  const withV = writeUmlautAsV((pinyin ?? 'xx').normalize('NFC'))
  pinyin = convertPinyinToToneNumbers(withV) ?? 'xx'
  return pinyin
    .toLowerCase()
    .replaceAll(/ü/g, 'v')
    .replaceAll(/([a-züv])[\s.!?]/g, '$15')
    .replaceAll(/([a-züv])$/g, '$15')
    .replaceAll(/[^a-z0-9v1-5]/g, '')
}
