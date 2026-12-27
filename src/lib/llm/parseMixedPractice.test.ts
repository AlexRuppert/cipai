import type { PlannedQuestion } from '@/lib/mixed-practice/plan'
import { describe, expect, test } from 'bun:test'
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
  const request = mixedPracticeRequest('A theme', 'normal', PLAN, {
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
  expect(request).not.toHaveProperty('difficulty')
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
      wrong: ['糖|tang2', '醋|cu4', '油|you2', '水|shui3'],
    },
    {
      kind: 'riddle',
      word: '筷子|kuai4zi5',
      clues: [
        { zh: '两|liang3 根|gen1', en: 'A clue.' },
        { zh: '桌子|zhuo1zi5 上|shang4', en: 'A clue.' },
        { zh: '吃|chi1 菜|cai4', en: 'A clue.' },
      ],
      wrong: ['糖|tang2', '醋|cu4', '油|you2', '水|shui3'],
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

test('reads why the choices are wrong', () => {
  const wrong = WRONG.map((item, i) => (i ? item : [...item, ' Too sweet. ']))
  expect(
    parse(
      { ...GAP, wrong },
      { ...RIDDLE, wrong },
      { ...ODD, swap: { ...ODD!.swap, why: 'Not food.' } },
      { ...DUEL, why: 'You have none to sell.' },
    ),
  ).toMatchObject([
    { whys: { 糖: 'Too sweet.' } },
    { whys: { 糖: 'Too sweet.' } },
    { why: 'Not food.' },
    { whys: { 卖: 'You have none to sell.' } },
  ])
})

test('allows longer sentences only in a harder round', () => {
  const words = [['盐', 'yan2'], ...Array(24).fill(['加', 'jia1'])]
  const read = (difficulty?: 'easier' | 'harder') =>
    parseMixedPractice({ questions: [{ ...GAP, words }, DUEL] }, PLAN, difficulty)
  expect(read()).toHaveLength(1)
  expect(read('easier')).toHaveLength(1)
  expect(read('harder')).toHaveLength(2)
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

describe('replies, stories and sentences to hear', () => {
  const plan = (['reply', 'mystery', 'listen'] as const).map((kind) => ({
    kind,
    word: BUY,
  }))
  const buy = clue(['我', 'wo3'], ['买', 'mai3'], ['鱼', 'yu2'], ['了', 'le5'])
  const other = clue(['好', 'hao3'])
  const reply = {
    id: 0,
    ...buy,
    replies: [other, clue(['大', 'da4']), clue(['小', 'xiao3'])],
  }
  const mystery = {
    ask: clue(['谁', 'shei2']),
    answer: 'The cat.',
    proof: '小。',
    story: [buy, other, clue(['小', 'xiao3']), other],
  }
  const listen = { id: 2, ...buy }
  const kinds = (
    questions: unknown[],
    planned: PlannedQuestion[] = plan,
    story?: unknown,
  ) =>
    parseMixedPractice({ questions, mystery: story }, planned).map(
      ({ kind }) => kind,
    )

  test('are read', () => {
    const sentence = '我|wo3 买|mai3 鱼|yu2 了|le5'
    const good = { zh: '好|hao3', en: 'A clue.' }
    expect(
      parseMixedPractice({ questions: [reply, listen], mystery }, plan),
    ).toEqual([
      {
        kind: 'reply',
        word: '买|mai3',
        sentence,
        en: 'A clue.',
        reply: good,
        wrong: ['大|da4', '小|xiao3'],
      },
      {
        kind: 'mystery',
        word: '买|mai3',
        ask: { zh: '谁|shei2', en: 'A clue.' },
        answer: 'The cat.',
        story: [
          { zh: sentence, en: 'A clue.' },
          good,
          { zh: '小|xiao3', en: 'A clue.' },
          good,
        ],
        proof: 2,
      },
      { kind: 'listen', word: '买|mai3', sentence, en: 'A clue.' },
    ])
  })

  test('have reasons for the wrong replies and the proof', () => {
    const [right, ...wrong] = reply.replies
    const replies = [right, wrong[0], { ...wrong[1], why: 'Not small.' }]
    expect(
      parseMixedPractice(
        {
          questions: [{ ...reply, replies }],
          mystery: { ...mystery, why: 'Cats like fish.' },
        },
        plan,
      ),
    ).toMatchObject([{ whys: { 小: 'Not small.' } }, { why: 'Cats like fish.' }])
  })

  test('may repeat the proof as a sentence', () => {
    const story = { ...mystery, proof: mystery.story[2] }
    expect(kinds([listen], plan, story)).toEqual(['mystery', 'listen'])
  })

  test('may have the proof in English', () => {
    const en = 'The cat is small.'
    const story = mystery.story.with(2, { ...mystery.story[2]!, en })
    const read = parseMixedPractice(
      { questions: [listen], mystery: { ...mystery, story, proof: en } },
      plan,
    )
    expect(read[0]).toMatchObject({ kind: 'mystery', proof: 2 })
  })

  test('may have the story among the questions', () => {
    expect(kinds([listen, { ...mystery, id: 1 }])).toEqual(['mystery', 'listen'])
  })

  test('are dropped if they cannot be answered', () => {
    const bad = [
      { ...reply, replies: reply.replies.slice(1) },
      { ...reply, replies: [other, other, reply.replies[1]] },
      { ...reply, words: other.words },
    ]
    const badStories = [
      { ...mystery, proof: '不' },
      { ...mystery, proof: '。' },
      { ...mystery, proof: '好' },
      { ...mystery, answer: undefined },
      { ...mystery, story: [...mystery.story, { en: 'No words.' }] },
      { ...mystery, story: mystery.story.with(0, other) },
      { ...mystery, ask: undefined },
    ]
    for (const question of bad) expect(kinds([question, listen])).toEqual(['listen'])
    for (const story of badStories)
      expect(kinds([listen], plan, story)).toEqual(['listen'])
    expect(
      kinds([reply, { ...listen, words: [['买', 'mai3'], ['鱼', 'yu2']] }]),
    ).toEqual(['reply'])
  })

  test('are not asked for if a saved sentence is there', () => {
    const [ready] = parseMixedPractice({ questions: [listen] }, plan)
    const planned = plan.with(2, { ...plan[2]!, ready } as never)
    const sent = mixedPracticeRequest('A theme', 'harder', planned, {
      known: [],
      knownWords: 0,
      knownCharacters: 0,
    })
    expect(sent).toMatchObject({ difficulty: 'harder' })
    expect(sent.questions.map(({ id }) => id)).toEqual([0, 1])
    expect(kinds([reply], planned)).toEqual(['reply', 'listen'])
    expect(() => kinds([], planned)).toThrow('unexpected format')
  })
})

test('rejects an answer without any usable question', () => {
  expect(() => parse()).toThrow('unexpected format')
  expect(() => parseMixedPractice('no', PLAN)).toThrow('unexpected format')
  expect(() => parse({ ...DUEL, words: [['卖', 'mai4'], ['买', 'mai3']] })).toThrow()
})
