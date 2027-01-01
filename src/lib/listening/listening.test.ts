import type { ListeningDto } from '@/server/api/listening/listening.schema'
import { describe, expect, test } from 'bun:test'
import { tokenizePinyin } from '../dictionary/pinyin'
import { NO_CHOICES, type WithAnswers } from '../training/choices'
import {
  addAnswer,
  chooseItems,
  countGroups,
  parseItems,
} from '../training/rounds'
import { CONTRASTS, counterpartFinder, findContrast } from './contrasts'
import {
  isRightNumber,
  makeNumber,
  NUMBER_KINDS,
  spread,
  toHanzi,
  toShortHanzi,
} from './numbers'
import { planNumbers, planSounds } from './round'

describe('words that differ in one sound', () => {
  test.each([
    ['zh-j', 'zhang1', ['jiang1']],
    ['zh-j', 'zhong1', ['jiong1']],
    ['zh-j', 'zhe4', []],
    ['sh-x', 'shou1shi5', ['xiu1shi5', 'shou1xi5']],
    ['zh-z', 'zhi4', ['zi4']],
    ['z-c', 'zhi4', []],
    ['z-c', 'zai4', ['cai4']],
    ['an-ang', 'dan1xin1', ['dang1xin1']],
    ['an-ang', 'dang1xin1', []],
    ['en-eng', 'ren2', ['reng2']],
    ['in-ing', 'lin2', ['ling2']],
    ['u-ü', 'lu4', ['lv4']],
    ['u-ü', 'lou4', []],
    ['u-ü', 'zhu4', []],
    ['r-l', 'ri4', []],
    ['r-l', 'ru4', ['lu4']],
  ])('%s: %s', (id, pinyin, others) => {
    expect(
      counterpartFinder(findContrast(id)!)(tokenizePinyin(pinyin)),
    ).toEqual(others)
  })

  test('each explains itself', () => {
    expect(new Set(CONTRASTS.map(({ id }) => id)).size).toBe(CONTRASTS.length)
    for (const { hint, sounds } of CONTRASTS)
      for (const sound of sounds) expect(hint).toContain(sound)
  })
})

test.each([
  [5, '五'],
  [10, '十'],
  [12, '十二'],
  [20, '二十'],
  [105, '一百零五'],
  [110, '一百一十'],
  [115, '一百一十五'],
  [222, '两百二十二'],
  [1005, '一千零五'],
  [1050, '一千零五十'],
  [2000, '两千'],
  [10_000, '一万'],
  [10_010, '一万零一十'],
  [20_500, '两万零五百'],
  [35_000, '三万五千'],
  [100_005, '十万零五'],
  [120_000, '十二万'],
  [1_020_000, '一百零二万'],
  [100_000_000, '一亿'],
  [101_000_000, '一亿零一百万'],
  [100_000_500, '一亿零五百'],
])('%i is said %s', (n, text) => {
  expect(toHanzi(n)).toBe(text)
})

test('the last unit can be left out', () => {
  expect(toShortHanzi(150)).toBe('一百五')
  expect(toShortHanzi(2300)).toBe('两千三')
  expect(toShortHanzi(35_000)).toBe('三万五')
  for (const n of [250, 100, 105, 15, 350_000, 1050])
    expect(toShortHanzi(n)).toBeNull()
})

describe('numbers to hear', () => {
  test.each([...NUMBER_KINDS])('%s can be typed and read', (kind) => {
    for (let i = 0; i < 500; i++) {
      const number = makeNumber(kind)
      const { charText, pinyinText, shown, answers } = number
      expect(charText).not.toMatch(/undefined|NaN/)
      expect(tokenizePinyin(pinyinText)).toHaveLength(
        charText.replaceAll('，', '').length,
      )
      expect(shown).toBeTruthy()
      for (const answer of answers) {
        expect(answer).toMatch(/^\d+([./:]\d+)?$/)
        expect(isRightNumber(answer, number)).toBe(true)
      }
      expect(isRightNumber('', number)).toBe(false)
    }
  })

  const heard = (kind: 'time' | 'price' | 'date', answers: string[]) => ({
    ...makeNumber(kind),
    answers,
  })
  test('zeros do not matter where nobody would mind', () => {
    expect(isRightNumber('12.50', heard('price', ['12.5']))).toBe(true)
    expect(isRightNumber('12', heard('price', ['12.5']))).toBe(false)
    expect(isRightNumber('100', heard('price', ['100']))).toBe(true)
    expect(isRightNumber('1', heard('price', ['100']))).toBe(false)
    expect(isRightNumber('03/05', heard('date', ['3/5']))).toBe(true)
    expect(isRightNumber('3:5', heard('time', ['3:05']))).toBe(true)
    expect(isRightNumber('3:50', heard('time', ['3:05']))).toBe(false)
  })

  test('no time is later than it can be', () => {
    for (let i = 0; i < 300; i++)
      for (const answer of makeNumber('time').answers)
        expect(Number(answer.split(':')[0])).toBeLessThan(24)
  })

  test('some large numbers are not round', () => {
    const all = Array.from({ length: 1000 }, () =>
      Number(makeNumber('large').answers[0]),
    )
    const full = all.filter((n) => n % 100 > 5)
    expect(full.length).toBeGreaterThan(200)
    expect(full.length).toBeLessThan(500)
    expect(Math.max(...full)).toBeLessThan(1_000_000)
  })

  test('the same kind does not come twice in a row', () => {
    const kinds = spread(['time', 'time', 'time', 'date', 'price', 'phone'])
    expect(kinds).toHaveLength(6)
    expect(kinds.filter((k) => k === 'time')).toHaveLength(3)
  })
})

describe('the items of a round', () => {
  const ITEMS = ['a', 'b', 'c', 'd', 'e', 'f']
  const EMPTY: WithAnswers = { answers: {}, ...NO_CHOICES }
  const size = { length: 10, perItem: 2 }

  test('come at most twice, chosen ones for sure', () => {
    for (let i = 0; i < 50; i++) {
      const round = chooseItems(ITEMS, { ...EMPTY, soon: ['f'] }, size)
      expect(round).toHaveLength(10)
      expect(round).toContain('f')
      for (const item of ITEMS)
        expect(round.filter((one) => one === item).length).toBeLessThan(3)
    }
  })

  test('are repeated only if hardly any are left', () => {
    const leftOut = ITEMS.slice(1)
    const round = chooseItems(ITEMS, { ...EMPTY, leftOut }, size)
    expect(round).toEqual(Array(10).fill('a'))
    expect(chooseItems(ITEMS, { ...EMPTY, leftOut: ITEMS }, size)).toEqual([])
  })

  test('come from the group first', () => {
    const training = addAnswer({ ...EMPTY, group: 'missed' }, 'c', false, 8)
    expect(countGroups(ITEMS, training)).toMatchObject({ missed: 1, new: 5 })
    const round = chooseItems(ITEMS, training, size)
    expect(round.filter((item) => item === 'c')).toHaveLength(2)
  })

  test('whatever was stored can be used', () => {
    const items = new Set(ITEMS)
    for (const stored of [null, 'x', '3', '{"answers":{"a":[1]}}'])
      expect(parseItems(stored, items)).toEqual(EMPTY)
    const saved = { ...EMPTY, answers: { a: [true], z: [true] }, soon: ['z'] }
    expect(parseItems(JSON.stringify(saved), items)).toEqual({
      ...EMPTY,
      answers: { a: [true] },
    })
  })
})

describe('the questions of a round', () => {
  const EMPTY: WithAnswers = { answers: {}, ...NO_CHOICES }
  const word = (charText: string, isOwn = false) => ({
    id: charText.codePointAt(0)!,
    charText,
    pinyinText: 'ni3',
    definitions: [],
    isOwn,
  })
  const pair = (contrast: string, a: string, b: string, isOwn = false) =>
    ({ contrast, words: [word(a, isOwn), word(b)] }) as ListeningDto.Pair
  const PAIRS = [
    pair('zh-j', '主', '举'),
    pair('zh-j', '丈', '酱', true),
    pair('sh-x', '深', '心'),
  ]

  test('take own words first and no pair twice', () => {
    const heard = new Set<ListeningDto.Pair>()
    const items = ['zh-j', 'r-l', 'zh-j', 'sh-x']
    const training = { ...EMPTY, answers: { 'sh-x': [false] } }
    const round = planSounds(items, training, PAIRS, heard)
    expect(round.map(({ item }) => item)).toEqual(['zh-j', 'zh-j', 'sh-x'])
    expect(round.map((q) => q.kind === 'sound' && q.pair)).toEqual([
      PAIRS[1]!,
      PAIRS[0]!,
      PAIRS[2]!,
    ])
    expect(round.map(({ reason }) => reason)).toEqual(['new', 'new', 'missed'])
    for (const question of round)
      if (question.kind === 'sound')
        expect(question.text).toBe(question.pair.words[question.asked].charText)
    // all were heard, so they may come again
    expect(planSounds(items, training, PAIRS, heard)).toHaveLength(3)
  })

  test('are made up for numbers', () => {
    const round = planNumbers(['time', 'date', 'time'], EMPTY)
    expect(round).toHaveLength(3)
    expect(round.every(({ text }) => text.length > 1)).toBe(true)
  })
})
