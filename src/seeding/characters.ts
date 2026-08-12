import { getKey } from '@/lib/dictionary/dictionary'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import type { CharactersPostInput } from '@/server/api/dictionary/characters/characters.schema'
import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import type { DictionaryEntry } from 'chinese-lexicon'
import { allEntries } from 'chinese-lexicon'
import { unique } from 'radashi'

function mergeDuplicates(entries: DictionaryEntry[]): DictionaryEntry[] {
  const seen: Record<string, DictionaryEntry> = {}
  for (const entry of entries) {
    const key = getKey(entry.simp, entry.pinyinTones ?? entry.pinyin)
    if (seen[key]) {
      // merge definitions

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
      seen[key] = entry
    }
  }
  return Object.values(seen)
}

export function createCharacter(entry: DictionaryEntry): CharactersPostInput {
  const pinyin = normalizePinyin(entry.pinyinTones ?? entry.pinyin)
  return {
    char: entry.simp,
    trad: entry.trad,
    pinyin: pinyin,
    hsk: entry.statistics.hskLevel,
    rank: entry.statistics.bookCharRank,
    components:
      entry.simpEtymology?.components.map((c) => {
        const pinyin = normalizePinyin(c.pinyin)

        return {
          type: c.type,
          char: c.char,
          notes: c.notes,
          definition: c.definition,
          pinyin: pinyin,
        }
      }) ?? [],
    definitions: entry.definitions,
  }
}

export async function createAllCharacters() {
  const merged = mergeDuplicates(
    allEntries.filter((entry) => entry.simp.length === 1),
  ).map(createCharacter)
  const inserted = await CharactersService.addCharacters(merged)
  return inserted
}
