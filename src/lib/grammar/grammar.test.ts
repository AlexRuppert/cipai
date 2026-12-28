import { describe, expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import catalogue from '@/assets/data/grammar/catalogue.json'
import {
  allChinese,
  practicedIn,
  findEntry,
  filterChapters,
  groupWords,
  hasHanzi,
  joinWords,
  neededWords,
  pointsAbout,
  pointsPossibleIn,
  readWords,
  splitChinese,
  type GrammarPoint,
} from './grammar'

test('reads words with parts, also of several words', () => {
  expect(
    readWords('我|wo3 什么|shen2me5|question word 都|dou1|都 吃|chi1|verb 。'),
  ).toEqual([
    { text: '我', pinyin: 'wo3' },
    { text: '什么', pinyin: 'shen2me5', part: 'question word' },
    { text: '都', pinyin: 'dou1', part: '都' },
    { text: '吃', pinyin: 'chi1', part: 'verb' },
    { text: '。', pinyin: '' },
  ])
})

test('reads slots with a number', () => {
  expect(readWords('坐|zuo4|verb 1 着|zhe5|着 看|kan4|verb 2 书|shu1')).toEqual(
    [
      { text: '坐', pinyin: 'zuo4', part: 'verb 1' },
      { text: '着', pinyin: 'zhe5', part: '着' },
      { text: '看', pinyin: 'kan4', part: 'verb 2' },
      { text: '书', pinyin: 'shu1' },
    ],
  )
})

test('groups the words of a slot, and keeps punctuation with them', () => {
  const groups = groupWords(
    readWords(
      '把|ba3|把 那|na4|object 本|ben3|object 上|shang4|上 来|lai2|来 。',
    ),
  )
  expect(
    groups.map(({ words, kind, label, after }) => [
      joinWords(words),
      kind,
      label,
      after,
    ]),
  ).toEqual([
    ['把', 'fixed', undefined, ''],
    ['那本', 'slot', 'object', ''],
    ['上', 'fixed', undefined, ''],
    ['来', 'fixed', undefined, '。'],
  ])
})

test('separates Chinese from English', () => {
  expect(splitChinese('With 没, 了 goes')).toEqual([
    { text: 'With ', isChinese: false },
    { text: '没', isChinese: true },
    { text: ', ', isChinese: false },
    { text: '了', isChinese: true },
    { text: ' goes', isChinese: false },
  ])
})

describe('findEntry', () => {
  const entries = [
    { charText: '得', pinyinText: 'dei3' },
    { charText: '得', pinyinText: 'de5' },
    { charText: '上', pinyinText: 'shang4' },
  ]
  test('takes the reading of the text', () => {
    expect(findEntry({ text: '得', pinyin: 'de5' }, entries)).toBe(entries[1])
  })
  test('accepts another tone, and nothing for other words', () => {
    expect(findEntry({ text: '上', pinyin: 'shang5' }, entries)).toBe(
      entries[2],
    )
    expect(findEntry({ text: '下', pinyin: 'xia4' }, entries)).toBeUndefined()
  })
})

test('needs each word once, also if several of the listed words contain it', () => {
  const point = {
    words: ['得', '得多'],
    marked: { 得: '得|de5', 得多: '得|de5 多|duo1' },
  } as Partial<GrammarPoint> as GrammarPoint
  expect(neededWords(point).map(({ text }) => text)).toEqual(['得', '多'])
})

test('leaves out chapters without a match', () => {
  const chapters = filterChapters(catalogue, ({ id }) => id === 'ba')
  expect(chapters.map(({ title }) => title)).toEqual(['Special patterns'])
})

test('finds the points about a word by its reading, the easiest first', () => {
  const about = (charText: string, pinyinText: string) =>
    pointsAbout({ charText, pinyinText }, catalogue).map(({ id }) => id)
  expect(about('得', 'dei3')).toEqual(['dei'])
  expect(about('得', 'de5')).toContain('degree-de')
  expect(about('得', 'de5')).not.toContain('dei')
  expect(about('得', 'de2')).toEqual([])
  expect(about('还是', 'hai2shi5')).toEqual(['haishi-or', 'had-better'])
  expect(about('猫', 'mao1')).toEqual([])
})

test('finds the points that a sentence could contain', () => {
  const possible = (sentence: string) =>
    pointsPossibleIn(sentence, catalogue).map(({ id }) => id)
  expect(possible('我听不懂。')).toContain('potential')
  expect(possible('他打破了杯子。')).toContain('result')
  expect(possible('这本书我看过。')).toContain('topic-first')
  expect(possible('我喜欢吃苹果。')).not.toContain('ba')
  expect(possible('我们休息休息吧。')).toContain('verb-double')
  expect(possible('她高高兴兴地走了。')).toContain('adjective-double')
  expect(possible('外面下起雨来了。')).toContain('qilai')
  expect(possible('他看了一本书。')).not.toContain('verb-double')
})

describe('the texts', async () => {
  const folder = 'src/assets/data/grammar/points'
  const points: GrammarPoint[] = await Promise.all(
    readdirSync(folder).map((file) => Bun.file(`${folder}/${file}`).json()),
  )
  const ids = catalogue.flatMap(({ points }) => points.map(({ id }) => id))

  test('have ids that are used once in the catalogue', () => {
    expect(new Set(ids).size).toBe(ids.length)
    const used = points.flatMap(({ id, compare }) => [
      id,
      ...(compare ?? []).map((other) => other.id),
    ])
    expect(used.filter((id) => !ids.includes(id))).toEqual([])
  })

  // otherwise AI is never offered the point for a sentence like these
  test('have examples in which their point is found', () => {
    const lost = points.flatMap((point) =>
      practicedIn(point).filter(
        ({ zh }) =>
          !pointsPossibleIn(zh, catalogue).some(
            (entry) => entry.id === point.id,
          ),
      ),
    )
    expect(lost).toEqual([])
  })

  // otherwise it is shown without pinyin; "bun run grammar fill" adds it
  test('have pinyin for all their Chinese', () => {
    const wrong = points.flatMap((point) =>
      allChinese(point).filter(
        (zh) =>
          !point.marked[zh] ||
          joinWords(readWords(point.marked[zh])) !== zh ||
          readWords(point.marked[zh]).some(
            ({ text, pinyin }) => hasHanzi(text) && !pinyin,
          ),
      ),
    )
    expect(wrong).toEqual([])
  })
})

test('Hanzi without pinyin are words, not punctuation', () => {
  const words = ['好', '书', '。'].map((text) => ({ text, pinyin: '' }))
  expect(groupWords(words).map(({ after }) => after)).toEqual(['', '。'])
})
