import { KNOWN_LEVEL } from '../flashcard/knowledge'
import type { TextToken } from './split-text'

/** About three printed pages. */
export const MAX_TEXT_LENGTH = 5000

/** That can be looked up, added or marked as known with one request. */
export const MAX_WORDS_AT_ONCE = 2000

export interface ReaderWord {
  id: number
  charText: string
  rank: number
  /** Index of `LEVEL_NAMES`; null without a flashcard. */
  level: number | null
  /** The user said so. */
  isKnown: boolean
}

export type WordStatus = 'known' | 'learning' | 'new'

export function statusOf({ level, isKnown }: ReaderWord): WordStatus {
  if (isKnown || (level ?? 0) >= KNOWN_LEVEL) return 'known'
  return level === null ? 'new' : 'learning'
}

/**
 * How strongly a word is shown: a new one fully, the others fainter the better they are
 * known, but never too faint to read.
 */
export function strengthOf(word: ReaderWord): number {
  const { level, isKnown } = word
  if (level === null && !isKnown) return 1
  const known = isKnown ? Math.max(level ?? 0, KNOWN_LEVEL) : (level ?? 0)
  return [0.9, 0.8, 0.7, 0.65, 0.6][known] ?? 0.6
}

/** The words after the user said that they know some of them, or took that back. */
export function withKnown<
  T extends ReaderWord & { hasFlashcards?: boolean | undefined },
>(
  words: T[],
  saved: { id: number; level: number | null }[],
  isKnown: boolean,
): T[] {
  const levels = new Map(saved.map(({ id, level }) => [id, level]))
  return words.map((word) => {
    const level = levels.get(word.id)
    if (level === undefined) return word
    return { ...word, isKnown, level, hasFlashcards: level !== null }
  })
}

/** The part of a long text that is read: up to the last sentence that fits. */
export function cutText(text: string): string {
  const whole = text.replaceAll(/\r\n?/g, '\n').trim()
  if (whole.length <= MAX_TEXT_LENGTH) return whole
  const start = whole.slice(0, MAX_TEXT_LENGTH)
  const sentences = start.match(/^[^]*[。！？!?\n]/)?.[0] ?? ''
  // without punctuation at a word, or at least not inside an emoji
  return sentences.length > MAX_TEXT_LENGTH / 2
    ? sentences.trimEnd()
    : start.replace(/[\uD800-\uDBFF]$/, '')
}

const countHanzi = (text: string) => text.match(/\p{Script=Han}/gu)?.length ?? 0

/** Whether a search is rather a text. Nearly all words of the dictionary are shorter. */
export const isText = (query: string) => countHanzi(query) >= 6

/** For a search that found nothing: more than one word may be the reason. */
export const mayBeText = (query: string) => countHanzi(query) >= 2

/** Readings that the user chose, by the characters in the dictionary. */
export type ChosenReadings = Record<string, number>

/** The word of a piece of text, with the chosen reading or else the likely one. */
export function wordOf<T extends ReaderWord>(
  token: TextToken,
  words: ReadonlyMap<number, T>,
  chosen: ChosenReadings,
): T | undefined {
  const readings = readingsOf(token, words)
  return (
    readings.find(({ id, charText }) => chosen[charText] === id) ?? readings[0]
  )
}

export const readingsOf = <T extends ReaderWord>(
  token: TextToken,
  words: ReadonlyMap<number, T>,
): T[] => (token.wordIds ?? []).flatMap((id) => words.get(id) ?? [])

export interface WordCount<T extends ReaderWord> {
  word: T
  /** How often it is in the text. */
  count: number
}

/** Each word of the text once. Two readings of the same characters are two words. */
export function countWords<T extends ReaderWord>(
  words: (T | undefined)[],
): WordCount<T>[] {
  const counts = new Map<number, WordCount<T>>()
  for (const word of words) {
    if (!word) continue
    const entry = counts.get(word.id)
    if (entry) entry.count++
    else counts.set(word.id, { word, count: 1 })
  }
  return [...counts.values()]
}

/**
 * Words that are not known yet and not in the library, the most useful first: common in
 * films and books, or repeated in this text.
 */
export function findNewWords<T extends ReaderWord>(
  counts: WordCount<T>[],
): WordCount<T>[] {
  const order = ({ word, count }: WordCount<T>) => word.rank / count ** 2
  return counts
    .filter(({ word }) => statusOf(word) === 'new')
    .toSorted((a, b) => order(a) - order(b))
}

/** How much of the running text is known: each word counts as often as it is there. */
export function measureText(counts: WordCount<ReaderWord>[]) {
  const amounts = { known: 0, learning: 0, new: 0 }
  const distinct = { ...amounts }
  for (const { word, count } of counts) {
    amounts[statusOf(word)] += count
    distinct[statusOf(word)]++
  }
  const total = amounts.known + amounts.learning + amounts.new
  // never 100% or 0% unless it is true
  const share = (amounts.known / total) * 100
  const percent = !total || !amounts.known ? 0 : Math.max(1, Math.floor(share))
  return { ...amounts, total, percent, distinct }
}

export function describeText({
  known,
  total,
  percent,
}: ReturnType<typeof measureText>): string {
  if (!total) return 'There are no Chinese words in this text.'
  if (known === total) return 'You know every word of this text!'
  if (!known) return 'Tap a word to see what it means.'
  return `You know ${percent}% of this text`
}

/** The sentence around a piece of the text, for reading it aloud. */
export function sentenceAt(tokens: TextToken[], index: number): string {
  const start = tokens
    .slice(0, index)
    .map(({ text }) => text)
    .join('')
  const text = tokens.map((token) => token.text).join('')
  const from = start.search(/[^。！？!?；;\n]*$/)
  const end = text.slice(start.length).search(/[。！？!?；;\n]/)
  return text.slice(from, end < 0 ? undefined : start.length + end + 1).trim()
}

/** A word or other piece, with the punctuation that must stay on the same line. */
export interface LinePart {
  /** Where the token is; missing for plain text. */
  index?: number
  before: string
  text: string
  after: string
}

const OPENING = /[“‘「『（(《〈【[]+$/
const CLOSING = /^[，。！？、；：”’」』）)》〉】\],.!?;:…%]+/

const isWord = (token: TextToken | undefined) =>
  !!token && (!!token.wordIds || token.pinyinText !== undefined)

/** Arranges the tokens in the lines of the text, which are empty between paragraphs. */
export function arrangeLines(tokens: TextToken[]): LinePart[][] {
  const lines: LinePart[][] = [[]]
  let opening = ''
  const addPlain = (text: string) => {
    if (text) lines.at(-1)!.push({ before: '', text, after: '' })
  }
  tokens.forEach((token, index) => {
    const { text } = token
    if (isWord(token)) {
      lines.at(-1)!.push({ index, before: opening, text, after: '' })
      opening = ''
      return
    }
    text.split('\n').forEach((piece, i, pieces) => {
      if (i > 0) lines.push([])
      const previous = lines.at(-1)!.at(-1)
      if (previous?.index !== undefined) {
        const closing = piece.match(CLOSING)?.[0] ?? ''
        previous.after += closing
        piece = piece.slice(closing.length)
      }
      const isLast = i === pieces.length - 1 && isWord(tokens[index + 1])
      opening = isLast ? (piece.match(OPENING)?.[0] ?? '') : ''
      addPlain(piece.slice(0, piece.length - opening.length))
    })
  })
  return lines
}

/** How many lines to draw after `from`, so that one step has about as many parts. */
export function nextLines(
  lines: LinePart[][],
  from: number,
  partsPerStep: number,
): number {
  let count = from
  for (let parts = 0; count < lines.length && parts < partsPerStep; count++)
    parts += lines[count]!.length
  return count
}
