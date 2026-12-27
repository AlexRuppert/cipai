import type { PlannedQuestion } from '@/lib/mixed-practice/plan'
import { expect, test } from 'bun:test'
import { mixedPracticeRequest, parseMixedPractice } from './parseMixedPractice'

const SALT = { word: '盐', pinyin: 'yan2', meaning: 'salt' }
const STICKS = { word: '筷子', pinyin: 'kuai4 zi5', meaning: 'chopsticks' }
const BUY = { word: '买', pinyin: 'mai3', meaning: 'to buy' }
const SELL = { word: '卖', pinyin: 'mai4', meaning: 'to sell' }
const PLAN: PlannedQuestion[] = [
  { kind: 'gap', word: SALT },
  { kind: 'riddle', word: STICKS },
  { kind: 'odd', word: STICKS },
  { kind: 'duel', word: BUY, other: SELL },
]

const WRONG = [
  ['糖', 'tang2'],
  ['醋', 'cu4'],
  ['油', 'you2'],
  ['水', 'shui3'],
]
const clue = (...words: string[][]) => ({ words, en: 'A clue.' })
const [GAP, RIDDLE, ODD, DUEL] = [
  {
    id: 0,
    en: ' Add some salt. ',
    words: [['加', 'jia1'], ['点', 'dian3'], ['盐', 'yan2'], ['吧', 'ba5'], ['。', '']],
    wrong: WRONG,
  },
  {
    id: 1,
    wrong: WRONG,
    clues: [
      clue(['两', 'liang3'], ['根', 'gen1']),
      // an ending such as 子 gives nothing away
      clue(['桌子', 'zhuo1zi5'], ['上', 'shang4']),
      clue(['吃', 'chi1'], ['菜', 'cai4']),
    ],
  },
  {
    id: 2,
    en: 'I eat rice with chopsticks.',
    words: [['我', 'wo3'], ['用', 'yong4'], ['筷子', 'kuai4zi5'], ['吃', 'chi1'], ['米饭', 'mi3fan4'], ['。', '']],
    swap: { right: '米饭', odd: ['手机', 'shou3ji1'] },
  },
  {
    id: 3,
    en: 'I want to buy this fish.',
    words: [['我', 'wo3'], ['要', 'yao4'], ['买', 'mai3'], ['鱼', 'yu2']],
  },
]
const parse = (...questions: unknown[]) =>
  parseMixedPractice({ questions }, PLAN)
/** Whether the question is dropped, next to a good one. */
const isDropped = (question: unknown) =>
  parse(question, { ...DUEL }).length === 1

test('sends the plan and only what the user knows of the words', () => {
  const request = mixedPracticeRequest('A theme', PLAN, {
    known: ['我', '有'],
    knownWords: 2,
    knownCharacters: 200,
  })
  expect(request).toMatchObject({
    theme: 'A theme',
    level: 'intermediate',
    known: '我 有',
    knownIsAll: true,
  })
  expect(request.questions[0]).toEqual({ id: 0, kind: 'gap', ...SALT })
  expect(request.questions[3]).toMatchObject({ other: '卖 (to sell)' })
})

test('reads all formats in the order of the plan', () => {
  expect(parse(DUEL, ODD, RIDDLE, GAP)).toEqual([
    {
      kind: 'gap',
      word: '盐|yan2',
      sentence: '加|jia1 点|dian3 盐|yan2 吧|ba5 。',
      en: 'Add some salt.',
      wrong: ['糖|tang2', '醋|cu4', '油|you2'],
    },
    {
      kind: 'riddle',
      word: '筷子|kuai4zi5',
      clues: [
        { zh: '两|liang3 根|gen1', en: 'A clue.' },
        { zh: '桌子|zhuo1zi5 上|shang4', en: 'A clue.' },
        { zh: '吃|chi1 菜|cai4', en: 'A clue.' },
      ],
      wrong: ['糖|tang2', '醋|cu4', '油|you2'],
    },
    {
      kind: 'odd',
      word: '筷子|kuai4zi5',
      sentence: '我|wo3 用|yong4 筷子|kuai4zi5 吃|chi1 米饭|mi3fan4 。',
      en: 'I eat rice with chopsticks.',
      right: '米饭|mi3fan4',
      odd: '手机|shou3ji1',
    },
    {
      kind: 'duel',
      word: '买|mai3',
      sentence: '我|wo3 要|yao4 买|mai3 鱼|yu2',
      en: 'I want to buy this fish.',
      wrong: ['卖|mai4'],
    },
  ])
})

test('drops questions that are unfair or broken', () => {
  const salt = ['盐', 'yan2']
  expect(isDropped({ ...GAP, words: [['加', 'jia1']] })).toBeTrue()
  expect(isDropped({ ...GAP, words: [salt, salt] })).toBeTrue()
  expect(isDropped({ ...GAP, words: [salt, ['加', '']] })).toBeTrue()
  expect(
    isDropped({ ...GAP, words: [salt, ...Array(20).fill(['加', 'jia1'])] }),
  ).toBeTrue()
  expect(isDropped({ ...GAP, en: '' })).toBeTrue()
  // the answer itself and one that comes twice do not count
  expect(
    isDropped({ ...GAP, wrong: [salt, WRONG[0], WRONG[0], WRONG[1]] }),
  ).toBeTrue()
  expect(
    isDropped({ ...RIDDLE, clues: RIDDLE!.clues!.slice(1) }),
  ).toBeTrue()
  expect(
    isDropped({
      ...RIDDLE,
      clues: RIDDLE!.clues!.with(0, clue(['碗筷', 'wan3kuai4'])),
    }),
  ).toBeTrue()
  const swap = (right: string, odd: string[]) => ({ ...ODD, swap: { right, odd } })
  expect(isDropped(swap('筷子', ['手机', 'shou3ji1']))).toBeTrue()
  expect(isDropped(swap('面条', ['手机', 'shou3ji1']))).toBeTrue()
  expect(isDropped(swap('米饭', ['我', 'wo3']))).toBeTrue()
  expect(isDropped({ ...ODD, swap: undefined })).toBeTrue()
  expect(isDropped(null)).toBeTrue()
  expect(isDropped(ODD)).toBeFalse()
})

test('rejects an answer without any usable question', () => {
  expect(() => parse()).toThrow('unexpected format')
  expect(() => parseMixedPractice('no', PLAN)).toThrow('unexpected format')
  expect(() => parse({ ...DUEL, words: [['卖', 'mai4'], ['买', 'mai3']] })).toThrow()
})
