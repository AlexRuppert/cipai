import { toSigns } from '../natural/signs'

/** As its syllables, the longest first. Null if it is no pinyin. */
function syllablesOf(text: string): string[] | null {
  if (!text) return []
  for (let length = Math.min(6, text.length); length > 0; length--) {
    const signs = toSigns(text.slice(0, length))
    const rest = signs && syllablesOf(text.slice(length))
    if (rest) return [signs, ...rest]
  }
  return null
}

/** A Chinese name in an English text, such as Xiaoming, in the signs for Chinese. The tones are unknown, so all are high. */
export function sayName(word: string): string | undefined {
  if (!/^[A-Z][a-z]+$/.test(word)) return undefined
  return syllablesOf(word.toLowerCase())
    ?.map((signs) => `${signs}1`)
    .join('')
}
