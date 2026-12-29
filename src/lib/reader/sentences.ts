import type { TextToken } from './split-text'

/** Where something starts and ends in a text. */
export type Range = readonly [from: number, to: number]

/** Closing quotes and repeated marks belong to the sentence before them. */
const SENTENCE_END = /[。！？!?；;]+[”’」』）)》】]*|\n/g

export const joinTokens = (tokens: Pick<TextToken, 'text'>[]) =>
  tokens.map(({ text }) => text).join('')

/** All sentences of a text, without the spaces around them. */
export function sentencesOf(text: string): Range[] {
  const ends = [...text.matchAll(SENTENCE_END)].map(
    ({ index, 0: mark }) => index + mark.length,
  )
  return [...ends, text.length].flatMap((to, i, all): Range[] => {
    const from = all[i - 1] ?? 0
    const piece = text.slice(from, to)
    const start = from + piece.length - piece.trimStart().length
    const length = piece.trim().length
    return length ? [[start, start + length]] : []
  })
}

/** Those that the ranges have in common with this one: the first and the last, or -1 for both. */
export const overlapping = (
  ranges: readonly Range[],
  [from, to]: Range,
): [first: number, last: number] => [
  ranges.findIndex((range) => range[1] > from && range[0] < to),
  ranges.findLastIndex((range) => range[1] > from && range[0] < to),
]

/** Everywhere that the text has it. */
export function placesIn(text: string, part: string): Range[] {
  const places: Range[] = []
  if (!part) return places
  for (
    let at = text.indexOf(part);
    at >= 0;
    at = text.indexOf(part, at + part.length)
  )
    places.push([at, at + part.length])
  return places
}

/** The sentences of a text; those that AI explained together, as in a quote, are one. */
export function unitsOf(text: string, explained: Iterable<string>): Range[] {
  const sentences = sentencesOf(text)
  const starts = new Map(sentences.map(([from], i) => [from, i]))
  const ends = new Map(sentences.map(([, to], i) => [to, i]))
  /** The number of the last sentence, by that of the first. */
  const joined = new Map<number, number>()
  for (const sentence of explained)
    for (const [from, to] of placesIn(text, sentence)) {
      const first = starts.get(from)
      const last = ends.get(to)
      if (first !== undefined && last !== undefined && last > first)
        joined.set(first, Math.max(last, joined.get(first) ?? 0))
    }
  const units: Range[] = []
  for (let i = 0; i < sentences.length; i++) {
    const last = joined.get(i) ?? i
    units.push([sentences[i]![0], sentences[last]![1]])
    i = last
  }
  return units
}

/** Where each token is in the text that they make up. */
export function tokenRanges(tokens: Pick<TextToken, 'text'>[]): Range[] {
  let end = 0
  return tokens.map(({ text }) => {
    const start = end
    end += text.length
    return [start, end]
  })
}

/** Where the sentence around a token starts and ends in the text. */
export function sentenceRange(
  tokens: TextToken[],
  index: number,
  explained: Iterable<string> = [],
): Range {
  const place = tokenRanges(tokens)[index]!
  const units = unitsOf(joinTokens(tokens), explained)
  return units[overlapping(units, place)[0]] ?? place
}

/** The sentence around a token, for reading it aloud or explaining it. */
export const sentenceAt = (tokens: TextToken[], index: number) =>
  joinTokens(tokens).slice(...sentenceRange(tokens, index))
