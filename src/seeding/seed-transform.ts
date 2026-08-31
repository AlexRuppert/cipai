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

export function createPhrase(entry: DictionaryEntry): PhraseDto.Input.Post {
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
    rank: entry.statistics.bookCharRank || entry.statistics.bookWordRank,
    measureWord: potentialMeasureWords[0],
    definitions,
  }
}
