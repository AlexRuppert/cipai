import { getKey, MeasureWordParser } from '@/lib/dictionary/dictionary'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import type { PhrasesPostInput } from '@/server/api/dictionary/phrases/phrases.schema'
import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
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
    } else {
      seen[key] = entry
    }
  }
  return Object.values(seen)
}

export function createPhrase(entry: DictionaryEntry): PhrasesPostInput {
  const pinyin = normalizePinyin(entry.pinyinTones ?? entry.pinyin)
  const potentialMeasureWords = MeasureWordParser.extractSimplified(
    entry.definitions.find((d) => d.startsWith('CL:')) ?? '',
  )
  if (potentialMeasureWords.length) {
    entry.definitions = entry.definitions.filter((d) => !d.startsWith('CL:'))
  }
  return {
    charText: entry.simp,
    pinyinText: pinyin,
    hsk: entry.statistics.hskLevel,
    rank: entry.statistics.bookCharRank || entry.statistics.bookWordRank,
    measureWord: potentialMeasureWords?.[0],
    definitions: entry.definitions,
  }
}

export async function createAllPhrases() {
  const merged = mergeDuplicates(allEntries).map(createPhrase)

  const inserted = await PhrasesService.addPhrases(merged)
  return inserted
}
