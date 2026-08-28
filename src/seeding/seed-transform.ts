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
    if (seen[key]) {
      const newDefinitions =
        entry.boost > seen[key].boost
          ? [...entry.definitions, ...seen[key].definitions]
          : [...seen[key].definitions, ...entry.definitions]
      seen[key].definitions = unique(newDefinitions)
    } else {
      seen[key] = cloneEntry(entry)
    }
  }

  return Object.values(seen)
}

export function createCharacter(
  entry: DictionaryEntry,
): CharacterDto.Input.Post {
  const pinyin = normalizePinyin(entry.pinyinTones ?? entry.pinyin)

  return {
    char: entry.simp,
    trad: entry.trad,
    pinyin,
    hsk: entry.statistics.hskLevel,
    rank: entry.statistics.bookCharRank,
    components:
      entry.simpEtymology?.components.map((component) => {
        const pinyin = normalizePinyin(component.pinyin)

        return {
          type: component.type,
          char: component.char,
          notes: component.notes,
          definition: component.definition,
          pinyin,
        }
      }) ?? [],
    definitions: entry.definitions,
  }
}

export function createPhrase(entry: DictionaryEntry): PhraseDto.Input.Post {
  const pinyin = normalizePinyin(entry.pinyinTones ?? entry.pinyin)
  const potentialMeasureWords = MeasureWordParser.extractSimplified(
    entry.definitions.find((definition) => definition.startsWith('CL:')) ?? '',
  )
  const definitions = potentialMeasureWords.length
    ? entry.definitions.filter((definition) => !definition.startsWith('CL:'))
    : entry.definitions

  return {
    charText: entry.simp,
    pinyinText: pinyin,
    hsk: entry.statistics.hskLevel,
    rank: entry.statistics.bookCharRank || entry.statistics.bookWordRank,
    measureWord: potentialMeasureWords[0],
    definitions,
  }
}
