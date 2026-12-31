// Writes the official HSK words, for the levels and parts of speech in the dictionary and for the
// ready-made lists:
//   bun run scripts/hsk-lists.ts
// Only needed to change them. The results are in version control.
import type { SegmentsType } from '@/server/db/schema'
import { getKey } from '@/lib/dictionary/dictionary'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import { EXTRA_ENTRIES } from '@/seeding/extra-entries'
import { mergeEntries, rankByFrequency } from '@/seeding/seed-transform'
import { readSource } from '@/seeding/source'
import { writeFileSync } from 'node:fs'

/** The words of each level in the syllabus of November 2025, without a reading. 7 is 7 to 9. */
const WORDS =
  'https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/ca50123cd46c251820c2969a9657879a550df292/wordlists/exclusive/newest'
/** The syllabus of 2021, with readings. */
const READINGS =
  'https://raw.githubusercontent.com/ivankra/hsk30/4ff9e3915ce87baaecd7ebe263085573a4ea3192/hsk30.csv'
const LEVELS = [1, 2, 3, 4, 5, 6, 7]
const LISTED_LEVELS = [1, 2, 3, 4]

/** Chosen by hand: the reading to learn first, where neither the syllabus nor the frequency tells. */
const USUAL: Record<string, string> = {
  长: 'chang2',
  起来: 'qi3lai5',
  嗯: 'en4',
  调: 'tiao2',
  哈: 'ha1',
  播种: 'bo1zhong3',
  说道: 'shuo1dao4',
  裁缝: 'cai2feng5',
  哄: 'hong3',
  呵: 'he1',
  眯: 'mi1',
  熨: 'yun4',
  媳妇: 'xi2fu5',
  下场: 'xia4chang5',
  烟火: 'yan1huo5',
}
/** Chosen by hand: the only reading to learn, where the syllabus names one with another meaning. */
const MEANT: Record<string, string> = {
  说法: 'shuo1fa5',
  买卖: 'mai3mai5',
  标致: 'biao1zhi5',
  得罪: 'de2zui5',
  口音: 'kou3yin5',
  壳: 'ke2',
}
/** Where a level teaches another reading than the usual one. */
const LISTED: Record<string, string> = { 过: 'guo5' }

/** The names in the older syllabus. It also has some for parts of words, which say nothing here. */
const PARTS_OF_SPEECH: Record<string, SegmentsType> = {
  N: 'noun',
  V: 'verb',
  Adj: 'adjective',
  Adv: 'adverb',
  Pron: 'pronoun',
  Prep: 'preposition',
  Conj: 'conjunction',
  Aux: 'particle',
  M: 'measure word',
  Intj: 'interjection',
  Num: 'numeral',
}

interface Reading {
  pinyin: string
  /** How usual it is, 1 for the most frequent word. */
  rank: number
}

async function load(url: string): Promise<Response> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response
}

const merged = mergeEntries(readSource())
const ranks = rankByFrequency(merged, new Map())
const readingsOf = new Map<string, Reading[]>()
const addReading = (word: string, pinyin: string, rank = Infinity) =>
  readingsOf.set(word, [...(readingsOf.get(word) ?? []), { pinyin, rank }])
for (const entry of merged)
  addReading(entry.simp, normalizePinyin(entry.pinyin), ranks.get(entry))
for (const { charText, pinyinText, rank } of EXTRA_ENTRIES)
  addReading(charText, pinyinText, rank)

/** The lowest level of each reading in the older syllabus, by its key. */
const olderLevels = new Map<string, number>()
/** The parts of speech of each reading there, the main one first. */
const partsOfSpeech = new Map<string, Set<SegmentsType>>()
for (const line of (await (await load(READINGS)).text()).split('\n').slice(1)) {
  // the last column has 愛|爱[ai4], or several of them with slashes between
  const [, , , , posText = '', levelText] = line.split(',')
  const level = Number.parseInt(levelText)
  for (const [, word, pinyin] of line.matchAll(/\|([^|[\]/,]+)\[([^\]]+)\]/g)) {
    const key = getKey(word, pinyin)
    olderLevels.set(key, Math.min(olderLevels.get(key) ?? level, level))
    const parts = partsOfSpeech.get(key) ?? new Set()
    for (const name of posText.split('/'))
      if (PARTS_OF_SPEECH[name]) parts.add(PARTS_OF_SPEECH[name])
    if (parts.size) partsOfSpeech.set(key, parts)
  }
}

/** The usual reading of a word and others that are taught, the usual one first. */
function chooseReadings(word: string): Reading[] {
  const all = readingsOf.get(word)
  if (!all) throw new Error(`Not in the dictionary: ${word}`)
  const wanted = MEANT[word] ?? USUAL[word]
  const chosen = all.find(({ pinyin }) => pinyin === wanted)
  if (wanted && !chosen) throw new Error(`No such reading: ${word} ${wanted}`)
  if (chosen && MEANT[word]) return [chosen]
  const levelOf = ({ pinyin }: Reading) =>
    olderLevels.get(getKey(word, pinyin)) ?? Infinity
  const [usual, ...others] = all.toSorted(
    (a, b) =>
      Number(b.pinyin === wanted) - Number(a.pinyin === wanted) ||
      // both may be missing, and Infinity - Infinity is no number
      Math.sign(levelOf(a) - levelOf(b)) ||
      a.rank - b.rank,
  )
  if (!wanted && all.length > 1 && levelOf(usual) === Infinity)
    throw new Error(`Choose a reading: ${word} ${all.map((r) => r.pinyin)}`)
  return [usual, ...others.filter((reading) => levelOf(reading) < Infinity)]
}

const levels: Record<number, string[]> = {}
const lists: Record<number, string[]> = {}
const words = await Promise.all(
  LEVELS.map(async (level): Promise<{ simplified: string }[]> =>
    (await load(`${WORDS}/${level}.json`)).json(),
  ),
)
for (const [index, level] of LEVELS.entries()) {
  levels[level] ??= []
  const listed = words[index].map(({ simplified: word }) => {
    const [usual, ...others] = chooseReadings(word)
    levels[level].push(`${word} ${usual.pinyin}`)
    for (const { pinyin } of others) {
      const older = olderLevels.get(getKey(word, pinyin))!
      ;(levels[Math.max(level, older)] ??= []).push(`${word} ${pinyin}`)
    }
    return {
      text: `${word} ${LISTED[word] ?? usual.pinyin}`,
      // of the word, because the frequency of each reading is only a guess
      rank: Math.min(...readingsOf.get(word)!.map(({ rank }) => rank)),
    }
  })
  if (LISTED_LEVELS.includes(level))
    lists[level] = listed
      .toSorted((a, b) => a.rank - b.rank)
      .map(({ text }) => text)
}

const save = (name: string, value: unknown) =>
  writeFileSync(
    `src/assets/data/hsk/${name}.json`,
    `${JSON.stringify(value, null, 1)}\n`,
  )
save('levels', levels)
save('words', lists)
save(
  'parts-of-speech',
  Object.fromEntries(
    Object.values(levels)
      .flat()
      .flatMap((word) => {
        const [charText = '', pinyin = ''] = word.split(' ')
        const parts = partsOfSpeech.get(getKey(charText, pinyin))
        return parts ? [[word, [...parts]]] : []
      }),
  ),
)
console.log(
  LEVELS.map((level, i) => `HSK ${level}: ${words[i].length}`).join('\n'),
)
