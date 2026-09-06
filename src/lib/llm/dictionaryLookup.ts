import type { Result } from '@/../llm/system-prompts/lookup-dictionary'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import { invoke } from './ai'
import { systemPrompts } from './systemPrompts'
import type { SegmentsType } from '@/server/db/schema'
import { getKey } from '../dictionary/dictionary'

export async function lookupDictionary(
  query: string[],
): Promise<PhraseDto.Output.Get[]> {
  const systemPrompt = systemPrompts.lookupDictionary
  const data = (await invoke(systemPrompt, JSON.stringify(query))) as Result[]
  let result: Result[] = []
  if (!Array.isArray(data)) {
    result = [data]
  } else {
    result = data
  }

  return result.flatMap((el) =>
    el.entries.map((entry) => mapDictionaryToPhrase(entry)),
  )
}

function mapDictionaryToPhrase(
  entry: Result['entries'][number],
): PhraseDto.Output.Get {
  const example = entry.example
    ? {
        charText: entry.example.sentence,
        pinyinText: normalizePinyin(entry.example.pinyinToneNumbersText),
        translation: entry.example.translation,
      }
    : undefined

  const mapSegment = (
    segment: Result['entries'][number],
    order: number,
  ): PhraseDto.Output.GetSegment => ({
    id: 0,
    key: getKey(segment.charText, segment.pinyinToneNumbersText),
    charText: segment.charText,
    pinyinText: normalizePinyin(segment.pinyinToneNumbersText),
    definitions: segment.definitions,
    measureWord: segment.measureWord ?? null,
    order,
    pos: segment.pos ?? 'unknown',
    type: 'word',
    source: 'LLM',
    hsk: 999999,
    rank: 999999,
    example: segment.example
      ? {
          charText: segment.example.sentence,
          pinyinText: normalizePinyin(segment.example.pinyinToneNumbersText),
          translation: segment.example.translation,
        }
      : undefined,
  })

  return {
    id: 0,
    key: getKey(entry.charText, entry.pinyinToneNumbersText),
    charText: entry.charText,
    pinyinText: normalizePinyin(entry.pinyinToneNumbersText),
    type: entry.segments?.length
      ? 'phrase'
      : entry.pos === 'phrase'
        ? 'phrase'
        : 'word',
    source: 'LLM',
    hsk: 999999,
    rank: 999999,
    definitions: entry.definitions,
    measureWord: entry.measureWord ?? null,
    example,
    segments: (entry.segments ?? []).map((segment, index) =>
      mapSegment(segment, index),
    ),
  }
}
