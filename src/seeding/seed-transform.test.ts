import { expect, test } from 'bun:test'
import {
  mergeEntries,
  addMeanings,
  putFirst,
  rankByFrequency,
  readMeanings,
} from './seed-transform'
import type { SourceEntry } from './source'

interface Details extends Partial<SourceEntry> {
  /** How often the word occurs, the same for all its readings. */
  share?: number
  /** How often a character is read like this. */
  count?: number
}

const entry = (
  simp: string,
  pinyin: string,
  { share, count, ...rest }: Details = {},
): SourceEntry => ({
  simp,
  trad: simp,
  pinyin,
  definitions: ['x'],
  measureWords: [],
  statistics: {
    movieWordCountPercent: share,
    bookWordCountPercent: share,
    pinyinFrequency: count,
  },
  ...rest,
})

const order = (entries: SourceEntry[], usual: string[] = []) => {
  const places = new Map(usual.map((key, index) => [key, index]))
  const ranks = rankByFrequency(entries, places)
  expect([...ranks.values()]).toEqual([...ranks.keys()].map((_, i) => i + 1))
  return [...ranks.keys()].map(({ simp, pinyin }) => simp + pinyin)
}

test('words are ranked by frequency, which is shared among their readings', () => {
  const thing = ['thing', 'stuff']
  expect(
    order([
      entry('囍', 'xi3'),
      entry('妾', 'qie4', { share: 0.001 }),
      entry('都', 'du1', { share: 0.4, count: 93 }),
      entry('都', 'dou1', { share: 0.4, count: 5680 }),
      entry('都', 'du4', { share: 0.4 }),
      entry('东西', 'dong1 xi1', { share: 0.2 }),
      entry('东西', 'dong1 xi5', { share: 0.2, definitions: thing }),
    ]),
  ).toEqual([
    '都dou1',
    '东西dong1 xi5',
    '东西dong1 xi1',
    '都du1',
    '妾qie4',
    '都du4',
  ])
})

test('the reading to learn first gets the largest share, whatever was counted', () => {
  const readings = [
    entry('弹', 'dan4', { share: 0.1, count: 300 }),
    entry('弹', 'tan2', { share: 0.1, count: 20 }),
    entry('弹', 'tan5', { share: 0.1, count: 40 }),
    entry('枪', 'qiang1', { share: 0.05, count: 9 }),
  ]
  expect(order(readings)).toEqual(['弹dan4', '枪qiang1', '弹tan5', '弹tan2'])
  expect(order(readings, ['弹-tan2', '弹-dan4'])).toEqual([
    '弹tan2',
    '枪qiang1',
    '弹dan4',
    '弹tan5',
  ])
})

test('a reading that is not taught gets little, even if nothing was counted', () => {
  const readings = [
    entry('女人', 'nv3ren2', { share: 0.1 }),
    entry('女人', 'nv3ren5', { share: 0.1 }),
    entry('妻子', 'qi1zi5', { share: 0.02 }),
  ]
  expect(order(readings, ['女人-nv3ren2', '妻子-qi1zi5'])).toEqual([
    '女人nv3ren2',
    '妻子qi1zi5',
    '女人nv3ren5',
  ])
})

const merge = (...forms: [pinyin: string, definitions: string[]][]) =>
  mergeEntries(
    forms.map(([pinyin, definitions]) => entry('里', pinyin, { definitions })),
  ).map(({ definitions }) => definitions)

test('the meanings of all traditional forms of a word are kept', () => {
  expect(
    merge(
      ['Li3', ['Li (surname)']],
      ['li3', ['variant of 里[lǐ]', 'lining']],
      ['li3', ['ancient measure']],
      ['li3', ['inside', 'interior', 'lining']],
    ),
  ).toEqual([
    [
      // the form with the most meanings, others, names, and variants of the word itself
      'inside',
      'interior',
      'lining',
      'ancient measure',
      'Li (surname)',
      'variant of 里[lǐ]',
    ],
  ])
  expect(merge(['li3', ['inside']], ['li5', ['in']])).toHaveLength(2)
})

test('merged forms have all measure words and the highest count of the reading', () => {
  const [merged] = mergeEntries([
    entry('面', 'mian4', { measureWords: ['张'], count: 20 }),
    entry('面', 'mian4', { measureWords: ['碗', '张'], count: 700 }),
    entry('面', 'mian4'),
  ])
  expect(merged.measureWords).toEqual(['张', '碗'])
  expect(merged.statistics.pinyinFrequency).toBe(700)
})

const meaningsOf = (simp: string, ...definitions: string[]) =>
  readMeanings(entry(simp, 'lu3', { definitions }))

test('old meanings are left out, unless there is nothing else', () => {
  expect(
    meaningsOf(
      '橹',
      'oar',
      'shield (old)',
      '(archaic) turret',
      'old variant of 卤[lǔ]',
    ),
  ).toEqual(['oar'])
  expect(meaningsOf('橹', 'shield (old)')).toEqual(['shield (old)'])
})

test('the word itself is no variant, and notes come last', () => {
  expect(
    meaningsOf(
      '橹',
      'variant of 橹[lǔ]',
      'Taiwan pr. [lú]',
      'also written 橹',
      'variant of 舻[lú]',
      'oar',
    ),
  ).toEqual(['oar', 'Taiwan pr. [lú]', 'variant of 舻[lú]'])
  expect(meaningsOf('橹', 'variant of 橹[lǔ]')).toEqual(['variant of 橹[lǔ]'])
  expect(
    meaningsOf('橹', 'oar', '(variant of 橹[lǔ]) oar', '(variant of 卤[lǔ]) x'),
  ).toEqual(['oar', '(variant of 卤[lǔ]) x'])
})

test('the meanings to learn first are given in full or by their start', () => {
  const all = ['a; b', 'c', 'a (rare)', 'd']
  expect(putFirst(all, ['d', 'a;'])).toEqual(['d', 'a; b', 'c', 'a (rare)'])
  expect(putFirst(['to go to', 'to go'], ['to go'])).toEqual([
    'to go',
    'to go to',
  ])
  expect(() => putFirst(all, ['a'])).toThrow('2 meanings start with "a"')
  expect(() => putFirst(all, ['x'])).toThrow('0 meanings start with "x"')
})

test('adds meanings by hand until the source has them itself', () => {
  expect(addMeanings(['lady'], ['wife'])).toEqual(['wife', 'lady'])
  expect(() => addMeanings(['lady', 'wife'], ['wife'])).toThrow('wife')
})
