import { containsHanzi } from '@/lib/dictionary/dictionary'
import { HSK_LEVELS } from '@/lib/dictionary/hsk'
import {
  isNote,
  isOutdated,
  translationsOf,
} from '@/lib/dictionary/meaning-text'
import {
  removePinyinToneMarks,
  syllableEnds,
  toSearchPinyin,
} from '@/lib/dictionary/pinyin'
import { essence, formsOf, withUmlaut, type SearchForm } from './search-forms'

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
const OTHER_KIND = 5 // "land" for "to land", or "foreign" for "foreign language"
const OTHER_ARTICLE = 2 // "moon" for "the moon"
const LATER_MEANING = 3
const LATER_TRANSLATION = 1
const MAX_LATER_MEANING = 9
/** An entry that only names another one. */
const REFERENCE = 8
/** A character that is mostly a part of words, such as 春, because 春天 is what one says. */
const PART_OF_WORDS = 2
/** A word that beginners learn is what others look for, too: 好吃 before 美味. */
const BASIC_WORD = 1
const BASIC_LEVEL = 4
const UMLAUT = 2 // "nu" can mean nü, but mostly means nu
const OTHER_TONES = 4

const plain = (text: string) =>
  text.normalize('NFC').replaceAll('\u200b', '').toLowerCase().trim()

const isPartOfWords = ({ charText, hsk }: SearchCandidate) =>
  [...charText].length === 1 && !HSK_LEVELS.includes(hsk)

/** A meaning in the forms that are compared, which takes longer than comparing them. */
interface Meaning {
  isAside: boolean
  translations: { raw: string; text: string }[]
}

const readMeaning = (definition: string): Meaning => ({
  isAside: isNote(definition) || isOutdated(definition),
  translations: translationsOf(definition).map((translation) => ({
    raw: plain(translation),
    text: ` ${essence(translation)} `,
  })),
})

function translationPenalty(
  { raw, text }: Meaning['translations'][number],
  { text: wanted, dropped }: SearchForm,
) {
  if (text === ` ${wanted} `)
    return !dropped || raw.includes(dropped)
      ? SAME
      : /to|language/.test(dropped)
        ? OTHER_KIND
        : OTHER_ARTICLE
  const position = text.indexOf(` ${wanted} `)
  if (position === 0) return MEANING_START
  if (position > 0) return MEANING_PART
  return raw.includes(wanted) ? MEANING_IN_NOTE : SCATTERED
}

/** Of "to speak; to talk", the translation that fits best counts, the first one most. */
function meaningPenalty(
  { isAside, translations }: Meaning,
  form: SearchForm,
  index: number,
) {
  const fit = Math.min(
    ...translations.map(
      (translation, place) =>
        translationPenalty(translation, form) + place * LATER_TRANSLATION,
    ),
  )
  return (
    (isAside ? Math.max(fit, MEANING_IN_NOTE) : fit) +
    Math.min(index * LATER_MEANING, MAX_LATER_MEANING)
  )
}

/**
 * Orders matches of a search: how well a word fits what was typed, weighed against how
 * often it is used. Hanzi that were typed exactly always come first. `forms` are the texts to look for
 * in the meanings.
 */
export function rankMatches<T extends SearchCandidate>(
  candidates: T[],
  query: string,
  forms: SearchForm[] = formsOf(query),
): T[] {
  const text = plain(query)
  const isHanzi = containsHanzi(query)
  const { pinyin, hasTones, ends } = toSearchPinyin(query)
  // what else the letters can mean
  const spellings = [
    { pinyin, penalty: 0 },
    { pinyin: withUmlaut(pinyin), penalty: UMLAUT },
  ].flatMap((spelling) =>
    spelling.pinyin ? [{ ...spelling, pinyin: spelling.pinyin }] : [],
  )
  // the tones may be wrong, or typed as they are spoken, as in "bú shì"
  const withoutTones =
    hasTones && !candidates.some(({ pinyinText }) => pinyinText === pinyin)
      ? removePinyinToneMarks(pinyin)
      : null

  function textPenalty(candidate: T) {
    if (isHanzi) {
      const own = plain(candidate.charText)
      if (own === text) return SAME
      return own.startsWith(text) ? HANZI_START : HANZI_PART
    }
    return Math.min(
      ...spellings.map(
        (spelling) =>
          pinyinPenalty(candidate, spelling.pinyin, hasTones) +
          spelling.penalty,
      ),
      withoutTones
        ? pinyinPenalty(candidate, withoutTones, false) + OTHER_TONES
        : Infinity,
    )
  }

  function pinyinPenalty(candidate: T, wanted: string, withTones: boolean) {
    const own = withTones ? candidate.pinyinText : candidate.pinyinTextNoTones
    const position = own.indexOf(wanted)
    if (position < 0) return Infinity
    if (ends.length) {
      const ownEnds = syllableEnds(candidate.pinyinText)
      if (!ends.every((end) => ownEnds.includes(position + end)))
        return PINYIN_INSIDE
    }
    if (own === wanted) return SAME
    if (position === 0) return PINYIN_START
    // "hao3" is a syllable of ni3hao3, but not of zhao3
    const isInsideSyllable =
      withTones && !own.split(/(?<=\d)/).includes(wanted.split(/(?<=\d)/)[0]!)
    return isInsideSyllable ? PINYIN_INSIDE : PINYIN_PART
  }

  function score(candidate: T) {
    const definitions = candidate.definitions ?? []
    const meanings =
      isHanzi || !forms.length ? [] : definitions.map(readMeaning)
    const penalty = Math.min(
      textPenalty(candidate),
      ...forms.flatMap((form) =>
        meanings.map(
          (meaning, index) =>
            meaningPenalty(meaning, form, index) + form.penalty,
        ),
      ),
      SCATTERED,
    )
    const isReference = definitions.length > 0 && definitions.every(isNote)
    return (
      Math.log2(Math.max(candidate.rank, 1)) +
      penalty +
      (isReference ? REFERENCE : 0) +
      (isPartOfWords(candidate) ? PART_OF_WORDS : 0) -
      (candidate.hsk <= BASIC_LEVEL ? BASIC_WORD : 0)
    )
  }

  return candidates
    .map((candidate) => ({ candidate, score: score(candidate) }))
    .sort((a, b) => a.score - b.score)
    .map(({ candidate }) => candidate)
}
