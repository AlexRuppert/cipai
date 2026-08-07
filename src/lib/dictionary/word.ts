import type { DictionaryEntry } from 'chinese-lexicon'
import type { LlmDictionaryEntrySegment } from '../llm/dictionaryLookup'
import {
  getKey,
  MeasureWordParser,
  type BaseDictionaryEntry,
} from './dictionary'
import { normalizePinyin } from './pinyin'
export interface Word extends BaseDictionaryEntry {
  charText: string
  pinyinToneNumbersText: string
  hsk?: number
  rank?: number
  measureWord?: string
  pos?:
    | 'noun'
    | 'verb'
    | 'adjective'
    | 'adverb'
    | 'pronoun'
    | 'preposition'
    | 'conjunction'
    | 'particle'
    | 'measure word'
    | 'interjection'
    | 'numeral'
    | 'idiom'
    | 'phrase'
  example?: {
    charText: string
    pinyinToneNumbersText: string
    translation: string
  }
}

function getWordKey(charText: string, pinyinToneNumbersText: string): string {
  return getKey(charText, pinyinToneNumbersText)
}

export function createWordFromDictionary(entry: DictionaryEntry): Word {
  const potentialMeasureWords = MeasureWordParser.extractSimplified(
    entry.definitions.find((d) => d.startsWith('CL:')) ?? '',
  )
  if (potentialMeasureWords.length) {
    entry.definitions = entry.definitions.filter((d) => !d.startsWith('CL:'))
  }

  return {
    key: getWordKey(entry.simp, entry.pinyinTones),
    type: 'word',
    charText: entry.simp,
    pinyinToneNumbersText: normalizePinyin(entry.pinyinTones),
    hsk: entry.statistics.hskLevel ?? -1,
    rank: entry.statistics.movieWordRank ?? -1,
    definitions: entry.definitions,
    measureWord: potentialMeasureWords[0],
  }
}
export function createWordFromLlm(entry: LlmDictionaryEntrySegment): Word {
  return {
    key: getWordKey(entry.charText, entry.pinyinToneNumbersText),
    type: 'word',
    charText: entry.charText,
    pinyinToneNumbersText: normalizePinyin(entry.pinyinToneNumbersText),
    definitions: entry.definitions,
    measureWord: entry.measureWord ?? undefined,
    pos: entry.pos,
    example: entry.example
      ? {
          charText: entry.example.sentence,
          pinyinToneNumbersText: normalizePinyin(
            entry.example.pinyinToneNumbersText,
          ),
          translation: entry.example.translation,
        }
      : undefined,
  }
}
