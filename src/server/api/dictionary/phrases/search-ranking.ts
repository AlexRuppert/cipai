import { containsHanzi } from '@/lib/dictionary/dictionary'
import { HSK_LEVELS } from '@/lib/dictionary/hsk'
import {
  isNote,
  isOutdated,
  translationsOf,
} from '@/lib/dictionary/meaning-text'
import { syllableEnds, toSearchPinyin } from '@/lib/dictionary/pinyin'

export interface SearchCandidate {
  charText: string
  pinyinText: string
  pinyinTextNoTones: string
  /** 1 for the most frequent word. */
  rank: number
  /** Only words of the syllabus have a level. */
  hsk: number
  definitions: string[] | null
}

// Penalties are in doublings of the rank: with a penalty of 5, a word comes after others
// that are up to 2^5 = 32 times rarer.
const SAME = 0
const HANZI_START = 30 // never before the word that was typed
const HANZI_PART = 32
const PINYIN_START = 8
const PINYIN_PART = 10
const PINYIN_INSIDE = 16
const MEANING_START = 5
const MEANING_PART = 7
const MEANING_IN_NOTE = 14
const SCATTERED = 32 // the typed words are not next to each other
const LATER_MEANING = 3
const LATER_TRANSLATION = 1
const MAX_LATER_MEANING = 8
/** An entry that only names another one. */
const REFERENCE = 8
/** A character that is mostly a part of words, such as 春, because 春天 is what one says. */
const PART_OF_WORDS = 2
const SINGULAR = 3 // "news" is more than several "new"

const plain = (text: string) =>
  text.normalize('NFC').replaceAll('\u200b', '').toLowerCase().trim()

/**
 * "to eat (a meal)" and "Eat!" both become "eat", and "Chinese language" is "Chinese" as
 * "English (language)" is "English". The gap in "... River" stays, as it is only for names.
 */
const essence = (text: string) =>
  plain(text)
    .replaceAll(/\([^)]*\)/g, ' ')
    .replace(/^\s*(\.{3}|…)/, 'x ')
    .replaceAll(/[^\p{L}\p{N}'\s-]/gu, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
    .replace(/^(?:to|a|an|the) (?=.)|(?<=.) language$/g, '')

const isPartOfWords = ({ charText, hsk }: SearchCandidate) =>
  [...charText].length === 1 && !HSK_LEVELS.includes(hsk)

/** "shoe" for "shoes", because entries have the singular; null if it is not a plural. */
export function singularOf(query: string): string | null {
  const text = essence(query)
  if (!/[a-z]{2}[a-hj-rtv-z]s$/.test(text)) return null
  if (text.endsWith('ies')) return text.replace(/ies$/, 'y')
  return text.replace(/(?<=ch|sh|ss|x)es$|s$/, '')
}

function translationPenalty(translation: string, wanted: string) {
  const meaning = ` ${essence(translation)} `
  const position = meaning.indexOf(` ${wanted} `)
  if (meaning === ` ${wanted} `) return SAME
  if (position === 0) return MEANING_START
  if (position > 0) return MEANING_PART
  return plain(translation).includes(wanted) ? MEANING_IN_NOTE : SCATTERED
}

/** Of "to speak; to talk", the translation that fits best counts, the first one most. */
function meaningPenalty(definition: string, wanted: string, index: number) {
  const fit = Math.min(
    ...translationsOf(definition).map(
      (text, place) =>
        translationPenalty(text, wanted) + place * LATER_TRANSLATION,
    ),
  )
  const isAside = isNote(definition) || isOutdated(definition)
  return (
    (isAside ? Math.max(fit, MEANING_IN_NOTE) : fit) +
    Math.min(index * LATER_MEANING, MAX_LATER_MEANING)
  )
}

/**
 * Orders matches of a search: how well a word fits what was typed, weighed against how
 * often it is used. Hanzi that were typed exactly always come first.
 */
export function rankMatches<T extends SearchCandidate>(
  candidates: T[],
  query: string,
): T[] {
  const text = plain(query)
  const isHanzi = containsHanzi(query)
  const { pinyin, hasTones, ends } = toSearchPinyin(query)
  const wanted = essence(query)
  const singular = singularOf(query)

  function textPenalty(candidate: T) {
    if (isHanzi) {
      const own = plain(candidate.charText)
      if (own === text) return SAME
      return own.startsWith(text) ? HANZI_START : HANZI_PART
    }
    if (!pinyin) return Infinity
    const own = hasTones ? candidate.pinyinText : candidate.pinyinTextNoTones
    const position = own.indexOf(pinyin)
    if (position < 0) return Infinity
    if (ends.length) {
      const ownEnds = syllableEnds(candidate.pinyinText)
      if (!ends.every((end) => ownEnds.includes(position + end)))
        return PINYIN_INSIDE
    }
    if (own === pinyin) return SAME
    if (position === 0) return PINYIN_START
    // "hao3" is a syllable of ni3hao3, but not of zhao3
    const isInsideSyllable =
      hasTones && !own.split(/(?<=\d)/).includes(pinyin.split(/(?<=\d)/)[0])
    return isInsideSyllable ? PINYIN_INSIDE : PINYIN_PART
  }

  function score(candidate: T) {
    const definitions = candidate.definitions ?? []
    const penalty = Math.min(
      textPenalty(candidate),
      ...(isHanzi || !wanted
        ? []
        : definitions.flatMap((definition, index) => [
            meaningPenalty(definition, wanted, index),
            singular
              ? SINGULAR + meaningPenalty(definition, singular, index)
              : Infinity,
          ])),
      SCATTERED,
    )
    const isReference = definitions.length > 0 && definitions.every(isNote)
    return (
      Math.log2(Math.max(candidate.rank, 1)) +
      penalty +
      (isReference ? REFERENCE : 0) +
      (isPartOfWords(candidate) ? PART_OF_WORDS : 0)
    )
  }

  return candidates
    .map((candidate) => ({ candidate, score: score(candidate) }))
    .sort((a, b) => a.score - b.score)
    .map(({ candidate }) => candidate)
}
