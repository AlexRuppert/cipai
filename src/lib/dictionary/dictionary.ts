import { normalizePinyin } from './pinyin'

export interface BaseDictionaryEntry {
  type: 'character' | 'word' | 'phrase'
  key: string
  definitions: string[]
}
const HANZI_REGEX =
  /[^\p{Script_Extensions=Han}\u2E80-\u2EFF\u2F00-\u2FD5\u3300-\u33FF]/gu
export function containsHanzi(text: string): boolean {
  return /[\p{Script_Extensions=Han}\u2E80-\u2EFF\u2F00-\u2FD5\u3300-\u33FF]/gu.test(
    text,
  )
}
export function normalizeHanzi(chars: string): string {
  return chars.replace(HANZI_REGEX, '')
}
export function getKey(charText: string, pinyin: string): string {
  pinyin = normalizePinyin(pinyin)
  charText = normalizeHanzi(charText)
  return `${charText}-${pinyin}`
}

export function stripPunctuation(text: string): string {
  return text.normalize('NFKC').replace(/[\p{P}\p{S}\s]+/gu, '')
}

export class MeasureWordParser {
  static extractSimplified(str: string): string[] {
    const matches = str.match(/\|([^\[\]]*?)\[/g)
    if (!matches) return []
    return matches.map((m) => m.replace(/\|/, '').replace(/\[$/, ''))
  }

  static extractFirstSimplified(str: string): string | null {
    const results = this.extractSimplified(str)
    return results.length > 0 ? results[0] : null
  }

  static extractAllWithPinyin(
    str: string,
  ): Array<{ simplified: string; traditional: string; pinyin: string }> {
    // More complex: extracts both traditional and simplified
    const results = []
    const pattern = /([^\|,]*?)\|([^\[\]]*?)\[([^\]]*)\]/g
    let match

    while ((match = pattern.exec(str)) !== null) {
      results.push({
        traditional: match[1].trim(),
        simplified: match[2],
        pinyin: match[3],
      })
    }
    return results
  }
}
