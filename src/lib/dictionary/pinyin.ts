import {
  toToneMarks,
  toToneNumbers,
  stripTonesAndLowercase,
  isNonPinyinWord,
} from 'pinyin-tone-tool'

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

  return toToneMarks(pinyinToneNumbers)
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

export function normalizePinyin(pinyin: string | undefined): string {
  pinyin = convertPinyinToToneNumbers(pinyin ?? 'xx') ?? 'xx'
  return pinyin
    .toLowerCase()
    .replaceAll(/(u:)|(ü)/g, 'v')
    .replaceAll(/([a-züv])[\s.!?]/g, '$15')
    .replaceAll(/([a-züv])$/g, '$15')
    .replaceAll(/[^a-z0-9v1-5]/g, '')
}
