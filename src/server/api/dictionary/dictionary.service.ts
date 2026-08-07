import type { Character } from '@/lib/dictionary/character'
import { createCharacter } from '@/lib/dictionary/character'
import { getKey } from '@/lib/dictionary/dictionary'
import { createWordFromDictionary, type Word } from '@/lib/dictionary/word'
import { getEntries, search, type DictionaryEntry } from 'chinese-lexicon'
export abstract class DictionaryService {
  static mergeDuplicates(entries: DictionaryEntry[]): DictionaryEntry[] {
    const seen: Record<string, DictionaryEntry> = {}
    for (const entry of entries) {
      const key = getKey(entry.simp, entry.pinyinTones)
      if (seen[key]) {
        // merge definitions
        seen[key].definitions = Array.from(
          new Set([...seen[key].definitions, ...entry.definitions]),
        )
      } else {
        seen[key] = entry
      }
    }
    return Object.values(seen)
  }

  static lookupEntry(query: string | string[]): DictionaryEntry[] {
    let entries: DictionaryEntry[] = []
    if (typeof query === 'string') {
      query = [query]
    }
    entries = query.map((q) => getEntries(q)).flat()
    entries = DictionaryService.mergeDuplicates(entries)
    return entries
  }

  static lookupCharacters(query: string | string[]): Character[] {
    let entries = DictionaryService.lookupEntry(query)
    return entries.map((entry) => createCharacter(entry))
  }

  static lookupWords(query: string | string[]): Word[] {
    let entries = DictionaryService.lookupEntry(query)
    return entries.map((entry) => createWordFromDictionary(entry))
  }

  static searchDictionary(query: string): (Character | Word)[] {
    let entries = search(query, 50)
    entries = DictionaryService.mergeDuplicates(entries)
    //const characters = entries.map((entry) => createCharacter(entry))
    const words = entries
      .map((entry) => createWordFromDictionary(entry))
      .toSorted((a, b) => {

        if ((a.hsk ?? 0) !== (b.hsk ?? 0)) {
          return (a.hsk ?? 0) - (b.hsk ?? 0)
        }
        return (a.rank ?? 0) - (b.rank ?? 0)
      })

    return [...words]
  }
}
