import { normalizePinyin, removePinyinToneMarks } from '@/lib/dictionary/pinyin'
import { MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
import type { ListWord } from '@/lib/word-lists/word-lists'

/** About 2,000 lines with pinyin and meaning. */
export const MAX_LIST_LENGTH = 200_000
/** No entry of the dictionary is longer. */
export const MAX_WORD_LENGTH = 50

/** A word of the list with what else was written beside it: pinyin, meaning or both. */
export interface ListedWord {
  text: string
  hints: string[]
  /** The heading above it, if the list has some. */
  section?: string
}

export interface WordList {
  words: ListedWord[]
  /** Lines without any Chinese characters. */
  skipped: number
  /** There were more words than can be added at once. */
  isCut: boolean
}

const HANZI = /\p{Script=Han}/u
const OTHER_LETTER = /(?!\p{Script=Han})\p{L}/u
const BETWEEN_FIELDS = /[,，;；|]/
/** What may separate a word from its pinyin or meaning inside one field. */
const BETWEEN_WORDS = /[\s()（）[\]【】{}《》<>:：=–—-]+/u

const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
}

/** Without the HTML and sounds of Anki, and without invisible characters. */
const cleanField = (field: string) =>
  field
    .replaceAll(/<\/?[a-z][^<>]*>|\[sound:[^\]]*\]/gi, ' ')
    .replaceAll(
      /&(nbsp|amp|lt|gt|quot|#39);/g,
      (_, name: string) => ENTITIES[name]!,
    )
    .replaceAll(/[\u200b\u200e\u200f\u2060\ufeff]/g, '')
    .normalize('NFC')
    .trim()

/** Lines cut into fields. A field in quotation marks may contain tabs and line breaks. */
function splitRecords(text: string): string[][] {
  const quoted = /"((?:[^"]|"")*)"[^\S\t\n]*(?=\t|\n|$)/y
  const plain = /[^\t\n]*/y
  const records: string[][] = [[]]
  let at = 0
  while (at <= text.length) {
    quoted.lastIndex = plain.lastIndex = at
    const inQuotes = text[at] === '"' ? quoted.exec(text) : null
    const field = inQuotes
      ? inQuotes[1]!.replaceAll('""', '"')
      : plain.exec(text)![0]
    records.at(-1)!.push(field)
    at = inQuotes ? quoted.lastIndex : plain.lastIndex
    if (text[at] === '\n') records.push([])
    at++
  }
  return records
}

/** Without numbering such as "1." and without punctuation around it. */
const trimWord = (word: string) =>
  word
    .replace(/^\d+[.．、)）]/, '')
    .replaceAll(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '')

/** One word, or a few that are written like 你好/您好. */
const splitWord = (word: string) =>
  word
    .split(/[/、]/)
    .map(trimWord)
    .filter((part) => HANZI.test(part))

/** The word is the first thing written in Chinese; the rest without Chinese are hints. */
function readFields(fields: string[]): ListedWord[] {
  const index = fields.findIndex((field) => HANZI.test(field))
  if (index < 0) return []
  // 你好nǐhǎo, but not T恤 or 卡拉OK
  const field = fields[index]!.replaceAll(/(\p{Script=Han})(?=\p{Ll})/gu, '$1 ')
    // 好/hao3/good, but not 你好/您好
    .replaceAll(/(\p{Script=Han})\/(?!\p{Script=Han})/gu, '$1 ')
    .replaceAll(/(\P{Script=Han})\//gu, '$1 ')
  const parts = field.split(BETWEEN_WORDS)
  const word = parts.find((part) => HANZI.test(part)) ?? ''
  const beside = parts.filter((part) => !HANZI.test(part)).join(' ')
  const hints = [beside, ...fields.filter((other) => !HANZI.test(other))]
    .map((hint) => hint.trim())
    .filter((hint) => OTHER_LETTER.test(hint))
  return splitWord(word).map((text) => ({ text, hints }))
}

function readRecord(record: string[]): ListedWord[] {
  if (record.length > 1) return readFields(record)
  const line = record[0] ?? ''
  if (!OTHER_LETTER.test(line)) {
    return line
      .split(BETWEEN_FIELDS)
      .flatMap((field) => field.split(BETWEEN_WORDS))
      .flatMap(splitWord)
      .map((text) => ({ text, hints: [] }))
  }
  // here the comma may also be in quotation marks, as in 你好,"hello, hi"
  const fields = line.replaceAll('"', '').split(BETWEEN_FIELDS)
  const isPair = (field: string) =>
    HANZI.test(field) && OTHER_LETTER.test(field)
  return fields.filter(isPair).length > 1
    ? fields.flatMap((field) => readFields([field]))
    : readFields(fields)
}

/** A line such as "# Lesson 1"; "#1" is a number. */
const HEADING = /^#{1,6}\s+(\S.*)$/
/** As long as the name of a section may be. */
const MAX_HEADING_LENGTH = 100

/** Columns that Anki uses itself, by the lines at the top of its files. */
function findAnkiColumns(text: string): Set<number> {
  const headers = text.matchAll(/^#(?:guid|notetype|deck|tags) column:(\d+)/gm)
  return new Set([...headers].map(([, column]) => Number(column) - 1))
}

/**
 * Finds the words in a list: one per line with pinyin and meaning, if any, in any order
 * and separated by tabs, commas or spaces, several Chinese words on a line, or a text
 * file from Anki. Headings divide it into sections; a word may be in several of them.
 */
export function parseWordList(text: string): WordList {
  const lines = text.replaceAll(/\r\n?/g, '\n')
  const ankiColumns = findAnkiColumns(lines)
  const words = new Map<string, ListedWord>()
  let skipped = 0
  let section: string | undefined
  for (const fields of splitRecords(lines)) {
    if (/^#[a-z ]+:/.test(fields[0]!)) continue
    const record = fields
      .filter((_, index) => !ankiColumns.has(index))
      .map(cleanField)
    if (!record.some(Boolean)) continue
    const heading = record.length === 1 && HEADING.exec(record[0]!)
    if (heading) {
      section = heading[1]!.slice(0, MAX_HEADING_LENGTH).trim()
      continue
    }
    const found = readRecord(record)
    if (!found.length) skipped++
    for (const word of found) {
      const key = JSON.stringify([word.text, word.hints, section])
      if (!words.has(key))
        words.set(key, section === undefined ? word : { ...word, section })
    }
  }
  return {
    words: [...words.values()].slice(0, MAX_WORDS_AT_ONCE),
    skipped,
    isCut: words.size > MAX_WORDS_AT_ONCE,
  }
}

interface Entry {
  id: number
  pinyinText: string
  definitions?: string[]
  /** Null without a flashcard. */
  level: number | null
  isKnown: boolean
}

/** Whether the hint is this pinyin, or begins with it as in "nǐ hǎo hello". */
function beginsWith(
  hint: string,
  pinyin: string,
  form: (text: string) => string | null,
) {
  const wanted = form(pinyin)
  const parts = hint.split(/[\s()[\]/]+/).filter(Boolean)
  return parts.some(
    (_, index) => form(parts.slice(0, index + 1).join(' ')) === wanted,
  )
}

const SMALL_WORDS = new Set(['to', 'the', 'of', 'an', 'or', 'and', 'be', 'in'])
const englishWords = (text: string) =>
  new Set(
    (text.toLowerCase().match(/[a-z]{2,}/g) ?? []).filter(
      (word) => !SMALL_WORDS.has(word),
    ),
  )

/** The readings that fit the hints best: by pinyin with tones, without, then by meaning. */
export function fitReadings<T extends Entry>(
  readings: T[],
  hints: string[],
): T[] {
  let left = readings
  for (const form of [normalizePinyin, removePinyinToneMarks]) {
    const fitting = left.filter(({ pinyinText }) =>
      hints.some((hint) => beginsWith(hint, pinyinText, form)),
    )
    if (fitting.length) left = fitting
    if (left.length <= 1) return left
  }
  const wanted = englishWords(hints.join(' '))
  const scores = left.map(({ definitions }) => {
    const meaning = englishWords((definitions ?? []).join(' '))
    return [...wanted].filter((word) => meaning.has(word)).length
  })
  const best = Math.max(...scores)
  return best > 0 ? left.filter((_, index) => scores[index] === best) : left
}

export interface SortedList<T extends Entry> {
  /** Not in the library, in the order of the list. */
  newWords: T[]
  /** Written alike, but only the user can tell which one is meant. */
  choices: { text: string; readings: T[] }[]
  /** In the library, or marked as known. */
  present: T[]
  /** Not in the dictionary. */
  unknown: string[]
}

const isPresent = ({ level, isKnown }: Entry) => level !== null || isKnown

/** Sorts the words by what can be done with them. `chosen` has the readings by text. */
export function sortWords<T extends Entry>(
  words: ListedWord[],
  readingsOf: (text: string) => T[],
  chosen: Record<string, number>,
): SortedList<T> {
  const found = new Map<number, T>()
  const choices = new Map<string, T[]>()
  const unknown = new Set<string>()
  for (const { text, hints } of words) {
    const readings = readingsOf(text)
    if (!readings.length) {
      unknown.add(text)
      continue
    }
    const fitting = fitReadings(readings, hints)
    const known = fitting.filter(isPresent)
    // whoever has one reading most likely means that one
    const sure = known.length ? known : fitting.length === 1 ? fitting : []
    if (!sure.length) choices.set(text, fitting)
    const picked = fitting.filter(({ id }) => id === chosen[text])
    for (const word of sure.length ? sure : picked) found.set(word.id, word)
  }
  const all = [...found.values()]
  return {
    newWords: all.filter((word) => !isPresent(word)),
    choices: [...choices].map(([text, readings]) => ({ text, readings })),
    present: all.filter(isPresent),
    unknown: [...unknown],
  }
}

/** Which entry a word means: the chosen one, or the one that is sure. */
export function entryOf<T extends Entry>(
  { text, hints }: ListedWord,
  readingsOf: (text: string) => T[],
  chosen: Record<string, number>,
): T | undefined {
  const fitting = fitReadings(readingsOf(text), hints)
  const known = fitting.filter(isPresent)
  return (
    fitting.find(({ id }) => id === chosen[text]) ??
    (known.length === 1 ? known[0] : undefined) ??
    (fitting.length === 1 ? fitting[0] : undefined)
  )
}

/**
 * The words as a list keeps them: with their reading if that is sure, otherwise only as they
 * are written.
 */
export function toListWords<T extends Entry & ListWord>(
  words: ListedWord[],
  readingsOf: (text: string) => T[],
  chosen: Record<string, number>,
): { charText: string; pinyinText?: string; section?: string }[] {
  return words.map((word) => {
    const { text, section } = word
    const entry = entryOf(word, readingsOf, chosen)
    const spellings = new Set(readingsOf(text).map((entry) => entry.charText))
    // all readings of a word in traditional characters are in simplified ones
    const [charText = text] = spellings.size === 1 ? spellings : []
    return {
      charText: entry?.charText ?? charText,
      ...(entry && { pinyinText: entry.pinyinText }),
      ...(section !== undefined && { section }),
    }
  })
}

/** Reads a text file, also from older Chinese programs and from Excel. */
export function decodeText(bytes: Uint8Array<ArrayBuffer>): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe)
    return new TextDecoder('utf-16le').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('gb18030').decode(bytes)
  }
}
