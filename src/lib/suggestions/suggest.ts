import {
  HSK_LEVELS,
  hskOf,
  OFFICIAL_SIZES,
  type Leveled,
} from '../dictionary/hsk'
import { isNote, isOutdated } from '../dictionary/meaning-text'
import {
  isSameReading,
  readingsIn,
  type KnownCharacters,
  type Word,
} from './shared-characters'

export interface Candidate extends Word {
  /** 1 for the most frequent word. */
  rank: number
}

/** Why a word is suggested. */
export interface Reason {
  /** Known characters, each with a word the user knows it from. */
  known: { char: string; word: string }[]
  /** The one character that is new, or the whole word if nothing of it is known. */
  newText: string
}

/** Later words are too rare to be worth a place in a library. */
export const MAX_RANK = 30_000
/** Up to here a word is so common that it is useful whatever the user knows. */
const EVERYDAY_RANK = 1500
/** A single character that is rarer is mostly a part of words. */
const MAX_SINGLE_RANK = 1000
const MAX_LENGTH = 4

// How many times more frequent a word must be to come before one of known characters only.
const NEW_CHARACTER = 3
const ALL_NEW = 40
/** 上 teaches little to someone who learned it in 上午. */
const KNOWN_FROM_WORDS = 4

/** Null if too much of the word is new. */
export function explain(
  { charText, pinyinText, rank }: Candidate,
  characters: KnownCharacters,
): Reason | null {
  const readings = readingsIn({ charText, pinyinText })
  if (readings.length !== charText.length || readings.length > MAX_LENGTH)
    return null
  if (readings.length === 1 && rank > MAX_SINGLE_RANK) return null

  const known: Reason['known'] = []
  const unknown = new Set<string>()
  for (const { char, pinyin } of readings) {
    const match = characters
      .get(char)
      ?.find((reading) => isSameReading(reading.pinyin, pinyin))
    if (!match) unknown.add(char)
    else if (!known.some((k) => k.char === char))
      known.push({ char, word: match.word })
  }
  if (known.length && unknown.size <= 1)
    return { known, newText: [...unknown].join('') }
  return rank <= EVERYDAY_RANK ? { known: [], newText: charText } : null
}

/** How many times more frequent a word must be to come before one of the level below. */
const PER_HSK_LEVEL = 3

/** The smaller, the earlier: frequent words first, those of known characters before others. */
export function order(
  { rank, charText }: Candidate,
  { known, newText }: Reason,
): number {
  if (!newText) return charText.length === 1 ? rank * KNOWN_FROM_WORDS : rank
  return rank * (known.length ? NEW_CHARACTER : ALL_NEW)
}

/** The highest HSK level of which the user knows at least half of the words, or 0. */
export function levelOfUser(known: Leveled[]): number {
  const counts = Map.groupBy(known, ({ hsk }) => hsk)
  return (
    HSK_LEVELS.findLast(
      (level) =>
        (counts.get(level)?.length ?? 0) * 2 >= OFFICIAL_SIZES[level - 1]!,
    ) ?? 0
  )
}

/**
 * How many times later a word comes because the user surely knows it. The syllabus leaves out what
 * its words explain, such as 这个 and 看到: too easy for someone who is levels further.
 */
export function delayOfEasy(word: Leveled, userLevel: number): number {
  const own = hskOf(word)
  if (!own?.isEstimate) return 1
  return PER_HSK_LEVEL ** Math.max(0, userLevel - own.level)
}

/**
 * The best words to learn next: easy and frequent. Frequency counts too, because rare words
 * such as 飞天 are in HSK 1 as well. What is chosen starts with the lowest level.
 */
export function chooseEasiest<T extends Leveled>(
  words: T[],
  count: number,
): T[] {
  const level = (word: T) => {
    const { level, isEstimate } = hskOf(word) ?? {
      level: HSK_LEVELS.length,
      isEstimate: true,
    }
    // official words are more useful than others that are as frequent, such as 开枪
    return isEstimate ? level + 1 : level
  }
  const difficulty = (word: T) => word.rank * PER_HSK_LEVEL ** level(word)
  return words
    .toSorted((a, b) => difficulty(a) - difficulty(b))
    .slice(0, count)
    .toSorted((a, b) => level(a) - level(b) || a.rank - b.rank)
}

const OFFENSIVE =
  /\b(fuck\w*|shit|bullshit|bitch|slut|whore|bastard|scoundrel|hooker|prostitut\w*|brothel|rape|penis|testicles|vagina|expletive|taboo curse|courtesan|make love|sexual|erotic|porn\w*|derog\.?|idiot)\b/i
/** What only makes sense inside a sentence, such as 了 or 们. */
const GRAMMAR =
  /^\([^)]*\)$|\b(particle|suffix|prefix|classifier|plural marker|aspect marker)\b/i
const NAME =
  /\b(surname|\(name\)|given name|constellation|province|prefecture|county|subprovincial|district|dynasty|\(\d{3,4}-)|^capital of\b|, capital\b/i

/** A name that starts with a capital letter, such as "Hollywood", but not "I". */
const isProperName = (definition: string) => /^[A-Z][a-z]/.test(definition)
/** Up to here such names are worth knowing: China, Chinese, Monday, America. */
const MAX_NAME_RANK = 3000

/** Whether a word is good to learn on its own, as far as its entry tells. */
export function isUseful(definitions: string[], rank: number): boolean {
  const [first] = definitions
  if (!first || isNote(first) || isOutdated(first)) return false
  if (NAME.test(first)) return false
  if (isProperName(first) && rank > MAX_NAME_RANK) return false
  // later meanings are rarer, such as that of 小姐 in slang
  return (
    !GRAMMAR.test(first) &&
    !/possessive particle/.test(definitions[1] ?? '') &&
    !definitions.slice(0, 2).some((text) => OFFENSIVE.test(text))
  )
}

/** In a few words, such as "You know 电 from 电脑 and 话 from 说话". */
export function describeReason({ known, newText }: Reason): string {
  if (!known.length) return 'One of the most common words'
  const charsOf = Map.groupBy(known, ({ word }) => word)
  const parts = [...charsOf].map(([word, items]) => {
    const chars = items.map(({ char }) => char).join('')
    return word === chars ? word : `${chars} from ${word}`
  })
  const last = parts.pop()!
  const all = parts.length ? `${parts.join(', ')} and ${last}` : last
  return newText ? `You know ${all}. New: ${newText}` : `You know ${all}`
}
