import { hasHanzi } from '@/lib/grammar/grammar'
import { placesOf } from '@/lib/grammar/marked-places'
import { canExplain, type SentenceExplanation } from './sentence-explanation'
import { overlapping, placesIn, unitsOf, type Range } from './sentences'
import type { TextToken } from './split-text'
import { statusOf, type ReaderWord } from './reading'
import { isUsualMeaning, type TextHelp, type WordHelp } from './text-help'

export interface TextSentence {
  range: Range
  text: string
  explanation?: SentenceExplanation
  isChinese: boolean
  /** It can be explained, but was not yet. */
  needsHelp: boolean
}
export type Pattern = NonNullable<SentenceExplanation['grammar']>[number]
/** An idiom, a figurative word or a fixed combination. */
export type Expression = NonNullable<SentenceExplanation['words']>[number] & {
  /** The token that it starts with. */
  first: number
}

const isExplainable = (sentence: string) =>
  hasHanzi(sentence) && canExplain(sentence)

/** How many sentences of a text AI can explain, and how many of them it has not explained yet. */
export function countPrepared(text: string, explained: ReadonlySet<string>) {
  const sentences = unitsOf(text, explained)
    .map((range) => text.slice(...range))
    .filter(isExplainable)
  const missing = sentences.filter((sentence) => !explained.has(sentence))
  return { sentences: sentences.length, missing: missing.length }
}

/** The sentences of a text with what AI said about each. */
export function sentencesWith(
  text: string,
  explanations: ReadonlyMap<string, SentenceExplanation>,
): TextSentence[] {
  return unitsOf(text, explanations.keys()).map((range) => {
    const sentence = text.slice(...range)
    const explanation = explanations.get(sentence)
    const isChinese = isExplainable(sentence)
    return {
      range,
      text: sentence,
      isChinese,
      needsHelp: isChinese && !explanation,
      ...(explanation && { explanation }),
    }
  })
}

const indexesOf = ([first, last]: [number, number]) =>
  first < 0 ? [] : Array.from({ length: last - first + 1 }, (_, i) => first + i)

const moved = ([from, to]: Range, by: number): Range => [from + by, to + by]

/** How AI reads words with several readings, by their token. The same word can be read in two ways. */
export function findReadings(
  sentences: TextSentence[],
  tokens: TextToken[],
  ranges: Range[],
): Map<number, string> {
  const found = new Map<number, string>()
  for (const { range, explanation } of sentences) {
    if (!explanation?.readings) continue
    const [first, last] = overlapping(ranges, range)
    const used = new Set<number>()
    for (const { word, pinyin } of explanation.readings)
      for (let i = first; i >= 0 && i <= last; i++) {
        if (tokens[i]!.text !== word || used.has(i)) continue
        used.add(i)
        found.set(i, pinyin)
        break
      }
  }
  return found
}

/** Who or what a name is, for each token that is a part of it. */
export function findNames(
  text: string,
  names: NonNullable<TextHelp['names']>,
  ranges: Range[],
) {
  const found = new Map<number, (typeof names)[number]>()
  // a longer name wins, as in 李明 and 李明的妈妈
  for (const entry of names.toSorted((a, b) => a.name.length - b.name.length))
    for (const place of placesIn(text, entry.name))
      for (const index of indexesOf(overlapping(ranges, place)))
        found.set(index, entry)
  return found
}

/** The grammar patterns that each token is a part of. */
export function findPatterns(
  sentences: TextSentence[],
  ranges: Range[],
): Map<number, Pattern[]> {
  const found = new Map<number, Pattern[]>()
  for (const { range, text, explanation } of sentences)
    for (const pattern of explanation?.grammar ?? []) {
      const indexes = placesOf(text, pattern).flatMap((place) =>
        indexesOf(overlapping(ranges, moved(place, range[0]))),
      )
      for (const index of new Set(indexes))
        found.set(index, [...(found.get(index) ?? []), pattern])
    }
  return found
}

export interface PatternInText extends Pattern {
  /** Its point, or the pattern itself outside the catalogue. */
  key: string
  /** How many sentences have it. */
  count: number
}

/** Each grammar pattern of a text once, in the order of the text, as its first sentence explains it. */
export function countPatterns(sentences: TextSentence[]): PatternInText[] {
  const found = new Map<string, PatternInText>()
  for (const { explanation } of sentences) {
    const patterns = (explanation?.grammar ?? []).map(
      (pattern) => [pattern.point ?? pattern.pattern, pattern] as const,
    )
    for (const [key, pattern] of new Map(patterns)) {
      const known = found.get(key)
      if (known) known.count++
      else found.set(key, { ...pattern, key, count: 1 })
    }
  }
  return [...found.values()]
}

/** The expressions that each token is a part of. */
export function findExpressions(
  sentences: TextSentence[],
  ranges: Range[],
): Map<number, Expression[]> {
  const found = new Map<number, Expression[]>()
  for (const { range, text, explanation } of sentences)
    for (const { word, meaning } of explanation?.words ?? [])
      for (const place of placesIn(text, word)) {
        const indexes = indexesOf(overlapping(ranges, moved(place, range[0])))
        for (const index of indexes)
          found.set(index, [
            ...(found.get(index) ?? []),
            { word, meaning, first: indexes[0]! },
          ])
      }
  return found
}

/** Whether a word that is not known means something here that its entry does not say. */
export const isSpecialHere = (
  help: WordHelp | undefined,
  word: Pick<ReaderWord, 'level' | 'isKnown'> & { definitions?: string[] },
) =>
  !!help?.here &&
  statusOf(word) !== 'known' &&
  !isUsualMeaning(help.here, word.definitions ?? [])
