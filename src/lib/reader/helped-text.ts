import { hasHanzi } from '@/lib/grammar/grammar'
import { placesOf } from '@/lib/grammar/marked-places'
import { canExplain, type SentenceExplanation } from './sentence-explanation'
import { overlapping, placesIn, unitsOf, type Range } from './sentences'
import type { TextToken } from './split-text'
import type { TextHelp } from './text-help'

export interface TextSentence {
  range: Range
  text: string
  explanation?: SentenceExplanation
  isChinese: boolean
  /** It can be explained, but was not yet. */
  needsHelp: boolean
}
export type Pattern = NonNullable<SentenceExplanation['grammar']>[number]

/** The sentences of a text with what AI said about each. */
export function sentencesWith(
  text: string,
  explanations: ReadonlyMap<string, SentenceExplanation>,
): TextSentence[] {
  return unitsOf(text, explanations.keys()).map((range) => {
    const sentence = text.slice(...range)
    const explanation = explanations.get(sentence)
    const isChinese = hasHanzi(sentence) && canExplain(sentence)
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
