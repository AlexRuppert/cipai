import { getKey, MeasureWordParser } from '@/lib/dictionary/dictionary'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import type { DictionaryEntry } from 'chinese-lexicon'
import { unique } from 'radashi'

function cloneEntry(entry: DictionaryEntry): DictionaryEntry {
  return {
    ...entry,
    definitions: [...entry.definitions],
  }
}

export function mergeCharacterEntries(
  entries: DictionaryEntry[],
): DictionaryEntry[] {
  const seen: Record<string, DictionaryEntry> = {}

  for (const entry of entries) {
    const key = getKey(entry.simp, entry.pinyinTones ?? entry.pinyin)
    if (seen[key]) {
      const newDefinitions =
        entry.boost > seen[key].boost
          ? [...entry.definitions, ...seen[key].definitions]
          : [...seen[key].definitions, ...entry.definitions]
      seen[key].definitions = unique(newDefinitions)

      if (
        !seen[key].simpEtymology?.components &&
        entry.simpEtymology?.components
      ) {
        seen[key].simpEtymology = entry.simpEtymology
      }
    } else {
      seen[key] = cloneEntry(entry)
    }
  }

  return Object.values(seen)
}

export function mergePhraseEntries(
  entries: DictionaryEntry[],
): DictionaryEntry[] {
  const seen: Record<string, DictionaryEntry> = {}

  for (const entry of entries) {
    const key = getKey(entry.simp, entry.pinyinTones ?? entry.pinyin)

    if (!seen[key]) {
      seen[key] = cloneEntry(entry)
      continue
    }

    let newDefinitions: string[] = []
    let newBoost = seen[key].boost

    if (entry.boost > seen[key].boost) {
      newDefinitions = entry.definitions.concat(seen[key].definitions)
      newBoost = entry.boost
    } else if (
      Math.abs(entry.boost - seen[key].boost) < 1e-5 &&
      entry['tradEtymology'] &&
      !seen[key]['tradEtymology']
    ) {
    } else {
      newDefinitions = seen[key].definitions.concat(entry.definitions)
      newBoost = seen[key].boost
    }

    seen[key].definitions = unique(newDefinitions)
    seen[key].boost = newBoost
  }

  return Object.values(seen)
}

export function createCharacter(
  entry: DictionaryEntry,
): CharacterDto.Input.Post {
  const pinyin = normalizePinyin(entry.pinyinTones ?? entry.pinyin)
  let definitions = entry.definitions.filter((definition) => {
    if (definition.startsWith('variant') && definition.includes(entry.simp)) {
      return false
    }
    if (definition.startsWith('CL:')) {
      return false
    }
    if (/\?archaic\?( variant)?/.test(definition)) {
      return false
    }
    if (definition.includes('(old)')) {
      return false
    }
    return true
  })
  return {
    char: entry.simp,
    trad: entry.trad,
    pinyin,
    hsk: entry.statistics.hskLevel,
    rank: entry.statistics.bookCharRank,
    definitions,
  }
}

/** A reading without a frequency of its own, among others that have one. */
const RARE_READING = 0.5

/**
 * The place of each word by how often it occurs in films and books, 1 for the most
 * frequent. It counts words, so characters that are mostly parts of others, like 师 in
 * 老师, come later than the word. The frequency of a word is shared among its readings.
 */
export function rankByFrequency(
  entries: DictionaryEntry[],
): Map<DictionaryEntry, number> {
  const readingsOf = new Map<string, DictionaryEntry[]>()
  for (const entry of entries) {
    const readings = readingsOf.get(entry.simp)
    if (readings) readings.push(entry)
    else readingsOf.set(entry.simp, [entry])
  }

  const frequencies = [...readingsOf.values()].flatMap((readings) => {
    const isCounted = readings.some((r) => r.statistics.pinyinFrequency)
    const mostUsed = Math.max(...readings.map(({ boost }) => boost))
    // without counts the source only says which reading is the usual one
    const weights = readings.map(({ statistics, boost }) =>
      isCounted
        ? statistics.pinyinFrequency || RARE_READING
        : boost === mostUsed
          ? 1
          : 0.05,
    )
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    return readings.map((entry, index) => {
      const { movieWordCountPercent = 0, bookWordCountPercent = 0 } =
        entry.statistics
      return {
        entry,
        frequency:
          ((movieWordCountPercent + bookWordCountPercent) * weights[index]) /
          total,
      }
    })
  })
  return new Map(
    frequencies
      .filter(({ frequency }) => frequency > 0)
      .sort((a, b) => b.frequency - a.frequency)
      .map(({ entry }, index) => [entry, index + 1]),
  )
}

export function createPhrase(
  entry: DictionaryEntry,
  rank: number | undefined,
): PhraseDto.Input.Post {
  const pinyin = normalizePinyin(entry.pinyinTones ?? entry.pinyin)
  const potentialMeasureWords = MeasureWordParser.extractSimplified(
    entry.definitions.find((definition) => definition.startsWith('CL:')) ?? '',
  )
  let definitions = potentialMeasureWords.length
    ? entry.definitions.filter((definition) => !definition.startsWith('CL:'))
    : entry.definitions

  definitions = definitions.filter((definition) => {
    if (definition.startsWith('variant') && definition.includes(entry.simp)) {
      return false
    }
    if (/\?archaic\?( variant)?/.test(definition)) {
      return false
    }
    if (definition.includes('(old)')) {
      return false
    }
    return true
  })

  return {
    charText: entry.simp,
    pinyinText: pinyin,
    hsk: entry.statistics.hskLevel,
    rank,
    measureWord: potentialMeasureWords[0],
    definitions,
  }
}
