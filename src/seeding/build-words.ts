import { sort, unique } from 'radashi'
import characterReadings from '@/assets/data/character-readings.json'
import levels from '@/assets/data/hsk/levels.json'
import officialParts from '@/assets/data/hsk/parts-of-speech.json'
import { getKey } from '@/lib/dictionary/dictionary'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import type { SegmentsType } from '@/server/db/schema'
import addedMeanings from './added-meanings.json'
import examples from './examples.json'
import mainMeanings from './main-meanings.json'
import measureWords from './measure-words.json'
import addedParts from './parts-of-speech.json'
import { followReferences } from './references'
import {
  addMeanings,
  mergeEntries,
  putFirst,
  rankByFrequency,
  readMeanings,
} from './seed-transform'
import { readSource } from './source'

/** The files made by hand name a word as "长 chang2". */
const keyOf = (word: string) => {
  const [charText, pinyin] = word.split(' ')
  return getKey(charText, pinyin)
}
const byKey = <T>(chosen: Record<string, T>) =>
  new Map(Object.entries(chosen).map(([word, value]) => [keyOf(word), value]))

const levelByKey = new Map(
  Object.entries(levels).flatMap(([level, words]) =>
    words.map((word) => [keyOf(word), Number(level)]),
  ),
)
/** Readings by their key in the order to learn them: the official ones by level, then others of single characters. */
const usualReadings = new Map(
  unique([
    ...levelByKey.keys(),
    ...characterReadings.flatMap(({ char, readings }) =>
      readings.map(({ pinyin }) => getKey(char, pinyin)),
    ),
  ]).map((key, index) => [key, index]),
)

/** After every rank. */
const UNRANKED = 1_000_000

/** All words and characters of the dictionary, for its tables. */
export function buildWords(): {
  phrases: PhraseDto.Input.Post[]
  characters: CharacterDto.Input.Post[]
} {
  const entries = mergeEntries(readSource())
  const ranks = rankByFrequency(entries, usualReadings)
  const added = byKey<string[]>(addedMeanings)
  const own = new Map(
    entries.map((entry) => {
      const key = getKey(entry.simp, entry.pinyin)
      return [key, addMeanings(readMeanings(entry), added.get(key) ?? [])]
    }),
  )
  const main = byKey<string[]>(mainMeanings)
  // null for words that need none, such as 年
  const measures = byKey<string | null>(measureWords)
  const sentences = byKey<string[]>(examples)
  const parts = byKey({ ...officialParts, ...addedParts } as Record<
    string,
    SegmentsType[]
  >)
  const unknown = [added, main, measures, sentences, parts]
    .flatMap((chosen) => [...chosen.keys()])
    .filter((key) => !own.has(key))
  if (unknown.length) throw new Error(`Not in the dictionary: ${unknown}`)

  const words = entries.map((entry) => {
    const key = getKey(entry.simp, entry.pinyin)
    const all = followReferences(key, (other) => own.get(other) ?? null)
    try {
      return {
        entry,
        key,
        hsk: levelByKey.get(key),
        definitions: putFirst(all, main.get(key) ?? []),
      }
    } catch (error) {
      throw new Error(`Main meanings of ${key}`, { cause: error })
    }
  })
  return {
    phrases: words.map(({ entry, key, hsk, definitions }) => {
      const [charText, pinyinText, translation] = sentences.get(key) ?? []
      return {
        charText: entry.simp,
        pinyinText: normalizePinyin(entry.pinyin),
        hsk,
        rank: ranks.get(entry),
        partsOfSpeech:
          parts.get(key) ??
          (definitions.some((text) => text.includes('(idiom)'))
            ? ['idiom']
            : undefined),
        measureWord: measures.has(key)
          ? measures.get(key)
          : entry.measureWords[0],
        definitions,
        ...(charText &&
          pinyinText &&
          translation && {
            example: {
              charText,
              pinyinText: normalizePinyin(pinyinText),
              translation,
            },
          }),
      }
    }),
    // the usual reading of each comes first
    characters: sort(
      words.filter(({ entry }) => entry.simp.length === 1),
      ({ entry, key }) =>
        ranks.get(entry) ??
        UNRANKED + (usualReadings.get(key) ?? usualReadings.size),
    ).map(({ entry, hsk, definitions }) => ({
      char: entry.simp,
      trad: entry.trad,
      pinyin: normalizePinyin(entry.pinyin),
      hsk,
      rank: entry.statistics.bookCharRank,
      definitions,
    })),
  }
}
