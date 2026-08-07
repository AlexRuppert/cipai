import type { LlmDictionaryEntry } from '../llm/dictionaryLookup'
import { getKey } from './dictionary'
import { normalizePinyin } from './pinyin'
import { createWordFromLlm, type Word } from './word'

export interface Phrase extends Word {
  charText: string
  pinyinToneNumbersText: string
  segments: Word[] // Optional, only for multi-character entries
}

function getPhraseKey(charText: string, pinyinToneNumbersText: string): string {
  return getKey(charText, pinyinToneNumbersText)
}

export function createPhraseFromLlm(entry: LlmDictionaryEntry): Phrase {
  return {
    key: getPhraseKey(entry.charText, entry.pinyinToneNumbersText),
    type: 'phrase',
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
    segments: entry.segments?.map((s) => createWordFromLlm(s)) ?? [],
  }
}
