import { toSearchPinyin } from '@/lib/dictionary/pinyin'
import {
  CHINESE,
  hasHanzi,
  neededWords,
  type CatalogueEntry,
  type Chapter,
  type GrammarPoint,
} from './grammar'

/** Whether the text is one or more of the words after each other, as 因为所以 is. */
const consistsOf = (text: string, words: string[]): boolean =>
  !text ||
  words.some(
    (word) =>
      word &&
      text.startsWith(word) &&
      consistsOf(text.slice(word.length), words),
  )

/** Lower is better; undefined if it does not fit. */
type Rank = number | undefined

function rankChinese(
  parts: string[],
  { words, pattern }: CatalogueEntry,
): Rank {
  // without a reading, as in "得|de5"
  const own = words.map((word) => word.split('|')[0] ?? '')
  if (parts.length === 1 && own.includes(parts[0]!)) return 0
  const all = [...own, ...(pattern.match(CHINESE) ?? [])]
  if (parts.every((part) => consistsOf(part, all))) return 1
  const isPart = parts.every((part) => all.some((word) => word.includes(part)))
  return isPart ? 2 : undefined
}

const withoutTones = (pinyin: string) => pinyin.replaceAll(/\d/g, '')

function rankPinyin(query: string, point: GrammarPoint | undefined): Rank {
  const { pinyin, hasTones } = toSearchPinyin(query)
  if (!pinyin || !point) return undefined
  const words = neededWords(point).map((word) =>
    hasTones ? word.pinyin : withoutTones(word.pinyin),
  )
  if (words.includes(pinyin)) return 0
  return consistsOf(pinyin, words) ? 1 : undefined
}

/** Only words and single spaces, without what "to eat" or "the more" start with. */
const simplify = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('’', "'")
    .replaceAll(/[^\p{L}\p{N}']+/gu, ' ')
    .trim()
    .replace(/^(?:to|the|an?) (?=.)/, '')

function rankEnglish(
  query: string,
  { title, terms = [] }: CatalogueEntry,
): Rank {
  const names = [title, ...terms].map(simplify)
  if (names.includes(query)) return 0
  if (names.some((name) => name.startsWith(`${query} `))) return 1
  if (names.some((name) => ` ${name} `.includes(` ${query} `))) return 2
  // the last word may still be typed
  return names.some((name) => ` ${name}`.includes(` ${query}`)) ? 3 : undefined
}

/**
 * The points that fit, the best first: by English terms, or by the Chinese words of their
 * patterns, such as "虽然 但是", or by their pinyin.
 */
export function searchPoints(
  text: string,
  chapters: Chapter[],
  texts: ReadonlyMap<string, GrammarPoint>,
): CatalogueEntry[] {
  const chinese = text.match(CHINESE) ?? []
  const query = simplify(text)
  if (!query) return []
  const rankOf = (entry: CatalogueEntry): Rank => {
    if (hasHanzi(text)) return rankChinese(chinese, entry)
    const ranks = [
      rankEnglish(query, entry),
      rankPinyin(text, texts.get(entry.id)),
    ].filter((rank) => rank !== undefined)
    return ranks.length ? Math.min(...ranks) : undefined
  }
  return chapters
    .flatMap(({ points }) => points)
    .flatMap((entry) => {
      const rank = rankOf(entry)
      return rank === undefined ? [] : [{ entry, rank }]
    })
    .sort((a, b) => a.rank - b.rank || a.entry.level - b.entry.level)
    .map(({ entry }) => entry)
}
