import cedict, { type CedictEntry } from 'cedict-json'
import {
  getStatistics,
  type WordStatistics,
} from 'chinese-lexicon/statistics/index.js'
import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'

/** An entry of CC-CEDICT. A word has several if its traditional forms differ. */
export interface SourceEntry {
  simp: string
  trad: string
  /** Numbered, and with a capital letter for names: "Zhong1 guo2". */
  pinyin: string
  definitions: string[]
  measureWords: string[]
  statistics: WordStatistics
}

/** Both forms of a word, as in 書|书. */
const PAIR = /[^\s|[\](),;:"“”/]+\|([^\s|[\](),;:"“”/]+)/g
/** As in "CL:本[ben3],冊|册[ce4]", either as a meaning of its own or as a note in one. */
const MEASURE_WORDS = / ?\(CL:[^()]*\)|^CL:.*/g

const writeTones = (pinyin: string) =>
  convertPinyinToToneMarks(
    // xx5 stands for a word that is left out
    pinyin
      .replaceAll(/u ?: ?/g, 'v')
      .replaceAll(' ,', ',')
      .replaceAll('xx5', '…'),
  )!

const tidy = (text: string) =>
  text
    .replaceAll(MEASURE_WORDS, '')
    .replaceAll(PAIR, '$1')
    .replaceAll(
      /\[([^\]]*\d[^\]]*)\]/g,
      (_, pinyin: string) => `[${writeTones(pinyin)}]`,
    )
    .trim()

const readMeasureWords = (text: string) =>
  (text.match(MEASURE_WORDS) ?? []).flatMap((list) =>
    [...list.replaceAll(PAIR, '$1').matchAll(/([^\s:,[\]]+)\[/g)].map(
      ([, hanzi]) => hanzi,
    ),
  )

/** With simplified characters and tone marks in the texts, and measure words apart. */
export function readEntry(entry: CedictEntry): SourceEntry {
  const { simplified: simp, traditional: trad, pinyin, english } = entry
  return {
    simp,
    trad,
    pinyin,
    definitions: english.map(tidy).filter(Boolean),
    measureWords: english.flatMap(readMeasureWords),
    statistics: getStatistics({ simp, trad, pinyin: writeTones(pinyin) }),
  }
}

/**
 * All entries of CC-CEDICT. How often words and readings occur comes from
 * chinese-lexicon, whose own copy of the dictionary is from 2019. Characters that only
 * Korean or Japanese has, such as 込, are left out: their pinyin is "xx5".
 */
export const readSource = (): SourceEntry[] =>
  cedict.map(readEntry).filter(({ pinyin }) => !pinyin.includes('xx'))
