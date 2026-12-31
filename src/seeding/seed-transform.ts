import { unique } from 'radashi'
import { getKey } from '@/lib/dictionary/dictionary'
import { isNote, isOutdated } from '@/lib/dictionary/meaning-text'
import type { SourceEntry } from './source'

/** Forms that are simplified to the same character call each other variants. */
const isVariantOfItself = (simp: string, text: string) =>
  /variant of /.test(text) && text.includes(`${simp}[`)

/** Ordinary forms of a word first, then names, then mere variants. */
const orderOfForm = ({ simp, pinyin, definitions }: SourceEntry) =>
  (definitions.some((text) => isVariantOfItself(simp, text)) ? 2 : 0) +
  (/^[A-Z]/.test(pinyin) ? 1 : 0)

/** One entry for each word and reading, as the source has one for each traditional form. */
export function mergeEntries(entries: SourceEntry[]): SourceEntry[] {
  const forms = Map.groupBy(entries, ({ simp, pinyin }) => getKey(simp, pinyin))
  return [...forms.values()].map((unsorted) => {
    const sorted = unsorted.toSorted(
      (a, b) =>
        orderOfForm(a) - orderOfForm(b) ||
        b.definitions.length - a.definitions.length,
    )
    const [first] = sorted
    const counts = sorted.map((form) => form.statistics.pinyinFrequency ?? 0)
    return {
      ...first,
      definitions: unique(sorted.flatMap((form) => form.definitions)),
      measureWords: unique(sorted.flatMap((form) => form.measureWords)),
      statistics: {
        ...first.statistics,
        pinyinFrequency: Math.max(...counts),
      },
    }
  })
}

/** Such as "also written 里[lǐ]" in 里, where only the traditional form differs. */
const isAboutItself = (simp: string, text: string) =>
  isNote(text) &&
  /\p{Script=Han}/u.test(text) &&
  !/\p{Script=Han}/u.test(text.replaceAll(simp, ''))

/** "just now" for "(variant of 才[cái]) just now" in 才. */
const withoutItself = (simp: string, text: string) =>
  text
    .replaceAll(/\((?:\w+ )?variant of ([^[]+)\[[^\]]*\]\)/g, (note, hanzi) =>
      hanzi === simp ? '' : note,
    )
    .trim()

/** Without what is old or about the word itself, unless there is nothing else. Notes come last. */
export function readMeanings({ simp, definitions }: SourceEntry): string[] {
  const current = definitions.filter(
    (text) => !isOutdated(text) && !isAboutItself(simp, text),
  )
  const all = unique(
    (current.length ? current : definitions).map((text) =>
      withoutItself(simp, text),
    ),
  )
  return [...all.filter((text) => !isNote(text)), ...all.filter(isNote)]
}

/** Puts meanings written by hand before those of the source, which lacks them. */
export function addMeanings(definitions: string[], added: string[]): string[] {
  const known = added.filter((text) => definitions.includes(text))
  if (known.length)
    throw new Error(`The source has these meanings itself: ${known}`)
  return [...added, ...definitions]
}

/** Moves the meanings to learn first to the front. Each is given in full or by its start. */
export function putFirst(definitions: string[], starts: string[]): string[] {
  const main = starts.map((start) => {
    if (definitions.includes(start)) return start
    const found = definitions.filter((text) => text.startsWith(start))
    if (found.length !== 1)
      throw new Error(`${found.length} meanings start with "${start}"`)
    return found[0]
  })
  return unique([...main, ...definitions])
}

/** A reading without a count of its own, among others that have one. */
const RARE_READING = 0.5
/** A reading of a word without any counts, if another one is taught or has more meanings. */
const LESSER_READING = 0.05

/**
 * The place of each word by how often it occurs in films and books, 1 for the most
 * frequent. It counts words, so characters that are mostly parts of others, like 师 in
 * 老师, come later than the word. The frequency of a word is shared among its readings,
 * and the reading that comes first in `usual`, by its key, gets the largest share.
 */
export function rankByFrequency(
  entries: SourceEntry[],
  usual: Map<string, number>,
): Map<SourceEntry, number> {
  const placeOf = ({ simp, pinyin }: SourceEntry) =>
    usual.get(getKey(simp, pinyin)) ?? Number.MAX_SAFE_INTEGER

  const frequencies = [
    ...Map.groupBy(entries, ({ simp }) => simp).values(),
  ].flatMap((readings) => {
    const isCounted = readings.some((r) => r.statistics.pinyinFrequency)
    // the ones that are taught, or else those with the most meanings
    const taught = readings.filter((r) => usual.has(getKey(r.simp, r.pinyin)))
    const most = Math.max(...readings.map((r) => r.definitions.length))
    const main = taught.length
      ? taught
      : readings.filter((r) => r.definitions.length === most)
    const weighted = readings
      .map((entry) => ({
        entry,
        weight: isCounted
          ? entry.statistics.pinyinFrequency || RARE_READING
          : main.includes(entry)
            ? 1
            : LESSER_READING,
      }))
      .toSorted((a, b) => b.weight - a.weight)
    const weights = weighted.map(({ weight }) => weight)
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    return weighted
      .toSorted((a, b) => placeOf(a.entry) - placeOf(b.entry))
      .map(({ entry }, index) => {
        const { movieWordCountPercent = 0, bookWordCountPercent = 0 } =
          entry.statistics
        const ofWord = movieWordCountPercent + bookWordCountPercent
        return { entry, frequency: (ofWord * weights[index]) / total }
      })
  })
  return new Map(
    frequencies
      .filter(({ frequency }) => frequency > 0)
      .sort((a, b) => b.frequency - a.frequency)
      .map(({ entry }, index) => [entry, index + 1]),
  )
}
