import { normalizePinyin } from '@/lib/dictionary/pinyin'
import {
  hasHanzi,
  joinWords,
  type MarkedWord,
} from '@/lib/grammar/grammar'
import { isText } from './checks'

export const listOf = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : []

/** Undefined unless there is a syllable for each character; 儿 may be part of the one before. */
function readPinyin(text: string, value: unknown): string | undefined {
  if (!isText(value)) return undefined
  const written = value.replaceAll(/[\s'’]/g, '')
  // the normal form would add tones that are missing
  if (!/^(\p{L}+[0-5])+$/u.test(written)) return undefined
  const pinyin = normalizePinyin(written)
  if (!/^([a-z]+[1-5])+$/.test(pinyin)) return undefined
  const missing = [...text].length - pinyin.replaceAll(/\D/g, '').length
  return missing === 0 || (missing === 1 && text.endsWith('儿'))
    ? pinyin
    : undefined
}

/** A word that AI wrote as ["朋友", "peng2you5", part]. Punctuation has no pinyin. */
export function readAiWord(value: unknown): MarkedWord | undefined {
  const [text, pinyin, part] = listOf(value)
  if (!isText(text)) return undefined
  if (/^\p{P}+$/u.test(text)) return { text, pinyin: '' }
  const read = /^\p{Script=Han}+$/u.test(text) && readPinyin(text, pinyin)
  if (!read) return undefined
  return { text, pinyin: read, ...(isText(part) && { part: part.trim() }) }
}

/** For `readWords`: "朋友|peng2you5". */
export const writeWord = ({ text, pinyin, part }: MarkedWord) =>
  [text, pinyin, part].filter(Boolean).join('|')

/** For `readWords`, such as "你好|ni3hao3 。". */
export const writeWords = (words: MarkedWord[]) =>
  words.map(writeWord).join(' ')

/** A sentence as a list of AI words. Undefined if one is unusable or it is too long. */
export function readSentence(
  value: unknown,
  maxLength: number,
): MarkedWord[] | undefined {
  const words = listOf(value).map(readAiWord)
  if (!words.length || !words.every((word) => word !== undefined))
    return undefined
  const text = joinWords(words)
  return hasHanzi(text) && [...text].length <= maxLength
    ? words.map(({ text, pinyin }) => ({ text, pinyin }))
    : undefined
}
