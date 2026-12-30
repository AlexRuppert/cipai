import { expect, test } from 'bun:test'
import type { Mission } from '@/lib/missions/mission'
import {
  goalsRequest,
  parseDialogue,
  parseGoals,
  parseReview,
  parseTurn,
  reviewRequest,
  turnRequest,
} from './parseMissions'

const words = [
  ['几', 'ji3'],
  ['位', 'wei4'],
  ['？', ''],
]
const line = { words, en: ' How many? ' }
const read = { zh: '几|ji3 位|wei4 ？', en: 'How many?' }
const mission: Mission = {
  id: 'a',
  situation: 'hotpot',
  goal: 'Order a mild broth',
  partner: 'the waiter',
  level: 'beginner',
  known: '吃 好',
  words: [{ charText: '锅底', pinyinText: 'guo1di3', meaning: 'soup base' }],
  dialogue: [],
  talk: [{ partner: read, said: '我们二个人。' }],
}
const UNEXPECTED = 'unexpected format'

test('the requests have the talk so far, and what changes comes last', () => {
  const talk = ['partner: 几位？', 'learner: 我们二个人。']
  const request = turnRequest(mission)
  expect(request).toMatchObject({ words: '锅底', known: '吃 好', left: 5 })
  expect(request.talk).toEqual(talk)
  expect(Object.keys(request).slice(-2)).toEqual(['talk', 'left'])
  expect(reviewRequest(mission)).toEqual({
    mission: 'review',
    goal: 'Order a mild broth',
    partner: 'the waiter',
    level: 'beginner',
    talk,
  })
  const [exchange] = mission.talk
  const spoken = { ...mission, talk: [{ ...exchange!, isSpoken: true }] }
  expect(reviewRequest(spoken)).toHaveProperty('spoken', true)
})

test('goals that were offered are sent, so that others come', () => {
  expect(goalsRequest('hotpot', 'beginner')).not.toHaveProperty('not')
  expect(goalsRequest('hotpot', 'beginner', [mission]).not).toEqual([
    'Order a mild broth',
  ])
})

test('unusable goals are dropped; none are an answer', () => {
  const good = [' Ask for the bill ', 'the waiter']
  expect(
    parseGoals({ goals: [good, ['Only a goal'], 'x', ['x'.repeat(200), 'a']] }),
  ).toEqual([{ goal: 'Ask for the bill', partner: 'the waiter' }])
  expect(parseGoals({ goals: [good, good, good, good] })).toHaveLength(3)
  expect(parseGoals({ goals: [] })).toEqual([])
  for (const bad of [null, [], {}, { goals: ['x'] }])
    expect(() => parseGoals(bad)).toThrow(UNEXPECTED)
})

test('a dialogue ends before a line that is unusable', () => {
  const lines = ['partner', 'learner', 'partner', 'learner'].map((by) => ({
    ...line,
    by,
  }))
  const bad = { ...line, words: [['几', 'ji']] }
  const opening = { ...line, hint: ' Say two ', done: true }
  const { dialogue, opening: first } = parseDialogue({
    lines: [...lines, bad, ...lines],
    opening,
  })
  expect(dialogue).toHaveLength(4)
  expect(dialogue[1]).toEqual({ ...read, isPartner: false })
  // the talk cannot be over before it began
  expect(first).toEqual(read)
  expect(() => parseDialogue({ lines: [bad, ...lines], opening })).toThrow(
    UNEXPECTED,
  )
  expect(() => parseDialogue({ lines, opening: bad })).toThrow(UNEXPECTED)
  expect(() => parseDialogue(null)).toThrow(UNEXPECTED)
})

test('a reply has a hint, or ends the talk', () => {
  expect(parseTurn({ ...line, done: false, hint: ' Say two ' })).toEqual({
    ...read,
    hint: 'Say two',
  })
  expect(parseTurn({ ...line, done: true, hint: 'x' })).toEqual({
    ...read,
    isLast: true,
  })
  for (const bad of [null, {}, { words }, { en: 'x', words: ['几'] }])
    expect(() => parseTurn(bad)).toThrow(UNEXPECTED)
})

const correction = (said: string, better: string) => ({
  said,
  better,
  why: 'Reason.',
})

test('only what the user said is corrected, and not only its punctuation', () => {
  const real = correction('我们二个人', '我们两个人')
  const { corrections } = parseReview(
    {
      corrections: [
        correction('我是老师', '我是学生'),
        correction('我们二个人', '我们二个人！'),
        { said: '我们二个人' },
        real,
      ],
      lacking: [],
    },
    mission,
  )
  expect(corrections).toEqual([real])
})

test('there are at most three corrections and five lacking words', () => {
  const { corrections, lacking } = parseReview(
    {
      corrections: Array.from({ length: 5 }, () => correction('二个', '两个')),
      lacking: ['一', '二', '三', '四', '五', '六'].map((zh) => [
        zh,
        'yi1',
        'a number',
      ]),
    },
    mission,
  )
  expect(corrections).toHaveLength(3)
  expect(lacking).toHaveLength(5)
})

test('lacking words come as lists or with names, each once', () => {
  const broth = { zh: '锅底', pinyin: 'guo1 di3', meaning: 'soup base' }
  const { lacking } = parseReview(
    {
      corrections: [],
      lacking: [broth, ['锅底', 'guo1di3', 'broth'], ['汤', 'tang1'], 'x'],
    },
    mission,
  )
  expect(lacking).toEqual([
    { charText: '锅底', pinyinText: 'guo1di3', meaning: 'broth' },
  ])
  expect(() => parseReview({ corrections: [] }, mission)).toThrow(UNEXPECTED)
})
