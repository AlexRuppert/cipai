import { expect, test } from 'bun:test'
import {
  answersOf,
  chineseOf,
  MAX_ANSWERS,
  parseMissions,
  playAgain,
  putMission,
  SAVED_MISSIONS,
  stepOf,
  turnOf,
  withAnswer,
  withoutMisheard,
  withReply,
  wordsOf,
  type Mission,
} from './mission'

const line = { zh: '几|ji3 位|wei4 ？', en: 'How many?' }
const mission: Mission = {
  id: 'a',
  situation: 'hotpot',
  goal: 'Order a mild broth',
  partner: 'the waiter',
  level: 'beginner',
  known: '',
  words: [{ charText: '锅底', pinyinText: 'guo1di3', meaning: 'soup base' }],
  dialogue: [{ ...line, isPartner: true }],
  talk: [{ partner: line }],
}

test('user and partner take turns until the last answer', () => {
  let played: Mission = { ...mission, isStarted: true }
  expect(stepOf(mission)).toBe('dialogue')
  expect(stepOf(played)).toBe('talk')
  for (let count = 1; count <= MAX_ANSWERS; count++) {
    expect(turnOf(played)).toBe('user')
    expect(withReply(played, line)).toBe(played)
    played = withAnswer(played, ' 两位 ', false)
    expect(turnOf(played)).toBe('partner')
    expect(withAnswer(played, '三位', false)).toBe(played)
    played = withReply(played, line)
    expect(answersOf(played)).toBe(count)
  }
  expect(turnOf(played)).toBe('over')
  expect(played.talk[0]!.said).toBe('两位')
})

test('the partner can end the talk earlier, and an empty answer is none', () => {
  expect(withAnswer(mission, '  ', false)).toBe(mission)
  const answered = withAnswer(mission, '两位', true)
  expect(answered.talk[0]!.isSpoken).toBe(true)
  expect(turnOf(withReply(answered, { ...line, isLast: true }))).toBe('over')
})

test('playing again starts with the same first line', () => {
  const review = { corrections: [], lacking: [] }
  const done = withReply(withAnswer(mission, '两位', false), line)
  expect(playAgain({ ...done, review }, 'b')).toEqual({
    ...mission,
    id: 'b',
    isStarted: true,
  })
})

test('the list keeps the newest missions, and changes one in its place', () => {
  let all: Mission[] = []
  for (let id = 0; id < SAVED_MISSIONS + 2; id++)
    all = putMission(all, { ...mission, id: `${id}` })
  expect(all.map(({ id }) => id)).toEqual(['6', '5', '4', '3', '2'])
  const changed = putMission(all, { ...mission, id: '4', isStarted: true })
  expect(changed[2]!.isStarted).toBe(true)
  expect(changed).toHaveLength(SAVED_MISSIONS)
})

test('damaged missions on the device are left out', () => {
  const damaged = [
    null,
    { ...mission, talk: [] },
    { ...mission, dialogue: [{ zh: 1 }] },
    { ...mission, words: ['锅底'] },
    { ...mission, review: { corrections: [{}], lacking: [] } },
  ]
  const stored = JSON.parse(JSON.stringify([...damaged, mission]))
  expect(parseMissions(stored)).toEqual([mission])
  expect(parseMissions('x')).toEqual([])
})

test('the words to look up are those of the dialogue and the partner', () => {
  const texts = wordsOf(chineseOf(mission)).map(({ text }) => text)
  expect(texts).toEqual(['几', '位', '几', '位'])
})

const readings = Object.entries({
  拉: 'la1',
  辣: 'la4',
  不: 'bu4',
  二: 'er4',
  两: 'liang3',
  位: 'wei4',
}).map(([char, pinyin]) => ({ char, pinyin }))
const misheard = { said: '不拉', better: '不辣。', why: 'Another word.' }
const wrong = { said: '二位', better: '两位', why: 'Use 两.' }
const spicy = { charText: '辣', pinyinText: 'la4', meaning: 'spicy' }
const two = { charText: '两', pinyinText: 'liang3', meaning: 'two' }
const review = { corrections: [misheard, wrong], lacking: [spicy, two] }

test('what speech recognition misheard is neither corrected nor lacking', () => {
  expect(withoutMisheard(review, ['不拉', '二位'], readings)).toEqual({
    corrections: [wrong],
    lacking: [two],
  })
})

test('a typed wrong character is corrected, also if it sounds the same', () => {
  const { corrections } = withoutMisheard(review, ['二位'], readings)
  expect(corrections).toEqual([misheard, wrong])
})

test('characters without a known reading do not count as the same', () => {
  const { corrections } = withoutMisheard(review, ['不拉', '二位'], [])
  expect(corrections).toEqual([misheard, wrong])
})
