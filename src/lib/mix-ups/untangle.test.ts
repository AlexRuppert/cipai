import { expect, test } from 'bun:test'
import type { MixUps } from './mix-ups'
import {
  canUntangle,
  compareParts,
  differentChars,
  differentPair,
  pairsToUntangle,
  planUntangle,
  QUESTIONS,
  type PairWord,
} from './untangle'

const word = (
  charText: string,
  pinyinText: string,
  definition: string,
  example?: [string, string],
): PairWord => ({
  charText,
  pinyinText,
  definitions: definition ? [definition] : [],
  example: example && {
    charText: example[0],
    pinyinText: '',
    translation: example[1],
  },
})
const BUY = word('买', 'mai3', 'to buy', ['我想买水。', 'I want to buy water.'])
const SELL = word('卖', 'mai4', 'to sell')
const KNOW = word('认识', 'ren4shi5', 'to know')
const SERIOUS = word('认真', 'ren4zhen1', 'serious')

test('marks the characters that differ, also by their reading alone', () => {
  expect(differentChars([KNOW, SERIOUS])).toEqual([[1], [1]])
  expect(
    differentChars([
      word('银行', 'yin2hang2', ''),
      word('银行', 'yin2xing2', ''),
    ]),
  ).toEqual([[1], [1]])
  // of different length, only what the other lacks
  expect(
    differentChars([word('学', 'xue2', ''), word('学习', 'xue2xi2', '')]),
  ).toEqual([[], [1]])
  expect(differentPair([KNOW, SERIOUS])).toEqual(['识', '真'])
  expect(
    differentPair([word('妈妈', 'ma1ma5', ''), word('再见', 'zai4jian4', '')]),
  ).toBeNull()
})

test('compares the parts of two characters', () => {
  const parts = (text: string) => [...text].map((char) => ({ char }))
  expect(compareParts(parts('讠青'), parts('氵青'))).toEqual([
    [
      { char: '讠', isOnlyHere: true },
      { char: '青', isOnlyHere: false },
    ],
    [
      { char: '氵', isOnlyHere: true },
      { char: '青', isOnlyHere: false },
    ],
  ])
  expect(compareParts([], parts('氵青'))).toBeNull()
  expect(compareParts(parts('己'), parts('已'))).toBeNull()
})

test('asks both equally often, at most twice in a row, in changing ways', () => {
  for (let i = 0; i < 50; i++) {
    const plan = planUntangle([BUY, SELL], { canHear: true })
    expect(plan).toHaveLength(QUESTIONS)
    expect(plan.filter(({ right }) => right === 0)).toHaveLength(3)
    const order = plan.map(({ right }) => right).join('')
    expect(order).not.toMatch(/000|111/)
    const kinds = plan.map(({ kind }) => kind)
    expect(kinds.some((kind, i) => kind === kinds[i + 1])).toBe(false)
    expect(new Set(kinds).size).toBeGreaterThan(2)
  }
})

test('asks only what has one right answer', () => {
  const kinds = (a: PairWord, b: PairWord, canHear = true) =>
    new Set(
      Array.from({ length: 20 }, () => planUntangle([a, b], { canHear }))
        .flat()
        .map(({ kind, right }) => `${right} ${kind}`),
    )
  expect(kinds(BUY, SELL, false)).toContain('0 gap')
  expect(kinds(BUY, SELL, false)).toContain('0 read')
  expect(kinds(BUY, SELL)).not.toContain('1 gap')
  // the same sound
  const [he, she] = [word('他', 'ta1', 'he'), word('她', 'ta1', 'she')]
  expect([...kinds(he, she)].toSorted()).toEqual([
    '0 meaning',
    '0 word',
    '1 meaning',
    '1 word',
  ])
  // the same meaning
  const help = word('帮助', 'bang1zhu4', 'to help', [
    '我帮助他。',
    'I help him.',
  ])
  expect(
    [...kinds(help, word('帮忙', 'bang1mang2', 'to help'))].toSorted(),
  ).toEqual(['0 hear', '1 hear'])
  expect(canUntangle([he, word('它', 'ta1', '')])).toBe(false)
  expect(planUntangle([he, word('它', 'ta1', '')])).toEqual([])
})

test('starts with pairs not told apart today, the most confused first', () => {
  const answer = (day: string, isRight = false) => ({
    day,
    asked: '买',
    isRight,
  })
  const mixUps: MixUps = {
    '买|卖': [
      ...['20', '21', '22'].map((day) => answer(`2026-12-${day}`)),
      answer('2026-12-29', true),
    ],
    '己|已': ['20', '21', '22'].map((day) => answer(`2026-12-${day}`)),
    '土|士': ['28', '28'].map((day) => answer(`2026-12-${day}`)),
    '大|太': [answer('2026-12-29')],
  }
  expect(pairsToUntangle(mixUps, '2026-12-29')).toEqual([
    '己|已',
    '土|士',
    '买|卖',
  ])
})
