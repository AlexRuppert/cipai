import { hasHanzi } from '@/lib/grammar/grammar'
import { tokenizeChinese } from '../dictionary/pinyin'
import { sentenceRange } from './reading'
import type { SentencePart } from './sentence-explanation'
import type { TextToken } from './split-text'

/** A word of a sentence, or what stands between two of them. */
export interface SentencePiece<T> {
  text: string
  /** Empty for punctuation, and if it is unknown. */
  pinyin: string
  entry?: T
}

export interface SentenceGroup<T> {
  /** Opening quotes and closing punctuation, which must stay on the same line. */
  before: string
  pieces: SentencePiece<T>[]
  after: string
  /** Missing for what AI left out. */
  meaning?: string
}

/** All words of a text, each with its entry. */
export const piecesOf = <T extends { pinyinText: string }>(
  tokens: TextToken[],
  words: (T | undefined)[],
): SentencePiece<T>[] =>
  tokens.map(({ text, pinyinText = '' }, i) => {
    const entry = words[i]
    return {
      text,
      pinyin: entry?.pinyinText ?? pinyinText,
      ...(entry && { entry }),
    }
  })

/** Those of the sentence around a token. */
export function piecesAt<T extends { pinyinText: string }>(
  tokens: TextToken[],
  words: (T | undefined)[],
  index: number,
): SentencePiece<T>[] {
  const [from, to] = sentenceRange(tokens, index)
  let end = 0
  return piecesOf(tokens, words).flatMap((piece) => {
    const start = end
    end += piece.text.length
    const text = piece.text.slice(
      Math.max(0, from - start),
      Math.max(0, to - start),
    )
    return text ? [{ ...piece, text }] : []
  })
}

/** Each character for itself, with the pinyin of the sentence. */
export const charactersOf = (
  text: string,
  pinyinText: string,
): { text: string; pinyin: string }[] =>
  tokenizeChinese(text, pinyinText).map(({ char, pinyin }) => ({
    text: char ?? '',
    pinyin: pinyin ?? '',
  }))

/**
 * Marks a word wherever it stands, also if it was cut into several pieces, as `groupWords` expects it.
 * Inside a longer word it is not marked.
 */
export function markWord<T>(
  pieces: SentencePiece<T>[],
  text: string,
): (SentencePiece<T> & { part?: string })[] {
  if (!hasHanzi(text)) return pieces
  const marked = new Set<number>()
  for (const start of pieces.keys()) {
    let found = ''
    let end = start
    while (end < pieces.length && found.length < text.length)
      found += pieces[end++]!.text
    if (found === text) for (let i = start; i < end; i++) marked.add(i)
  }
  return pieces.map((piece, i) =>
    marked.has(i) ? { ...piece, part: text } : piece,
  )
}

/** With the pinyin that belongs to the sentence, if it has some for each Hanzi. */
export function withPinyin<T>(
  pieces: SentencePiece<T>[],
  pinyinText: string,
): SentencePiece<T>[] {
  const sentence = pieces.map(({ text }) => text).join('')
  const characters = tokenizeChinese(sentence, pinyinText)
  if (characters.some(({ char, pinyin }) => hasHanzi(char) && !pinyin))
    return pieces
  let end = 0
  return pieces.map((piece) => {
    const start = end
    end += piece.text.length
    const pinyin = characters
      .slice(start, end)
      .map(({ pinyin }) => pinyin ?? '')
      .join('')
    return { ...piece, pinyin }
  })
}

const OPENING = /^[“‘「『（(《〈【[]+$/
const HAS_WORDS = /[\p{L}\p{N}]/u

/** Puts the words into the parts of AI, whose limits can differ from those of the dictionary. */
export function groupPieces<T>(
  pieces: SentencePiece<T>[],
  parts: SentencePart[],
): SentenceGroup<T>[] {
  const sentence = pieces.map(({ text }) => text).join('')
  const ranges: { from: number; to: number; meaning: string }[] = []
  for (const { text, meaning } of parts) {
    const from = sentence.indexOf(text, ranges.at(-1)?.to ?? 0)
    if (from >= 0) ranges.push({ from, to: from + text.length, meaning })
  }
  const limits = new Set(ranges.flatMap(({ from, to }) => [from, to]))

  const groups: (SentenceGroup<T> & { range?: (typeof ranges)[number] })[] = []
  let before = ''
  let end = 0
  for (const piece of pieces) {
    const start = end
    end += piece.text.length
    const characters = tokenizeChinese(piece.text, piece.pinyin)
    const cuts = characters
      .map((_, i) => i)
      .filter((i) => i > 0 && limits.has(start + i))
    for (const [n, from] of [0, ...cuts].entries()) {
      const to = cuts[n] ?? piece.text.length
      const part = {
        ...piece,
        text: piece.text.slice(from, to),
        pinyin: characters
          .slice(from, to)
          .map(({ pinyin }) => pinyin ?? '')
          .join(''),
      }
      const range = ranges.find(
        (r) => r.from <= start + from && start + from < r.to,
      )
      const last = groups.at(-1)
      if (!range && !HAS_WORDS.test(part.text)) {
        const text = part.text.trim()
        if (OPENING.test(text) || !last) before += text
        else last.after += text
      } else if (last && last.range === range && !last.after)
        last.pieces.push(part)
      else {
        groups.push({
          before,
          pieces: [part],
          after: '',
          ...(range && { range, meaning: range.meaning }),
        })
        before = ''
      }
    }
  }
  return groups.map(({ before, pieces, after, meaning }) => ({
    before,
    pieces,
    after,
    ...(meaning && { meaning }),
  }))
}
