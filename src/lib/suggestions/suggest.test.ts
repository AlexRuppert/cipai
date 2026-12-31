import { describe, expect, test } from 'bun:test'
import {
  collectCharacters,
  hasReading,
  isSameReading,
} from './shared-characters'
import {
  chooseEasiest,
  delayOfEasy,
  describeReason,
  explain,
  isUseful,
  levelOfUser,
  order,
} from './suggest'

const word = (charText: string, pinyinText: string, rank = 5000) => ({
  charText,
  pinyinText,
  rank,
})
const known = collectCharacters([
  word('电脑', 'dian4nao3'),
  word('说话', 'shuo1hua4'),
  word('银行', 'yin2hang2'),
  word('学生', 'xue2sheng5'),
])

describe('the reading of a character', () => {
  test('is the same with a neutral tone, but not with another tone or sound', () => {
    expect(isSameReading('sheng5', 'sheng1')).toBe(true)
    expect(isSameReading('zhang3', 'zhang4')).toBe(false)
    expect(isSameReading('hang2', 'xing2')).toBe(false)
    expect(isSameReading('r5', 'er2')).toBe(true)
  })

  test('is found in a word', () => {
    expect(hasReading(word('银行', 'yin2hang2'), '行', 'hang2')).toBe(true)
    expect(hasReading(word('银行', 'yin2hang2'), '行', 'xing2')).toBe(false)
  })
})

describe('why a word is suggested', () => {
  test('all characters are known from other words', () => {
    const reason = explain(word('电话', 'dian4hua4'), known)!
    expect(describeReason(reason)).toBe(
      'You know 电 from 电脑 and 话 from 说话',
    )
  })

  test('one character may be new, two may not', () => {
    const reason = explain(word('电视', 'dian4shi4'), known)!
    expect(describeReason(reason)).toBe('You know 电 from 电脑. New: 视')
    expect(explain(word('电影院', 'dian4ying3yuan4'), known)).toBeNull()
  })

  test('a character in another reading is new', () => {
    expect(explain(word('行为', 'xing2wei2'), known)).toBeNull()
    expect(explain(word('同行', 'tong2hang2'), known)?.newText).toBe('同')
  })

  test('nothing is known, but everybody needs the word', () => {
    const reason = explain(word('我们', 'wo3men5', 10), known)!
    expect(describeReason(reason)).toBe('One of the most common words')
  })

  test('names characters of the same word together, and single words by themselves', () => {
    const characters = collectCharacters([
      word('怎么样', 'zen3me5yang4'),
      word('我', 'wo3'),
    ])
    const text = (charText: string, pinyinText: string) =>
      describeReason(explain(word(charText, pinyinText), characters)!)
    expect(text('怎么', 'zen3me5')).toBe('You know 怎么 from 怎么样')
    expect(text('我们', 'wo3men5')).toBe('You know 我. New: 们')
  })

  test('leaves out rare single characters and long entries', () => {
    expect(explain(word('脑', 'nao3'), known)).toBeNull()
    expect(
      explain(word('电电电电电', 'dian4dian4dian4dian4dian4', 10), known),
    ).toBeNull()
  })

  test('prefers a word to a sentence as the place where it is known from', () => {
    const characters = collectCharacters([
      word('你今天想吃什么', 'ni3jin1tian1xiang3chi1shen2me5'),
      word('今年', 'jin1nian2'),
    ])
    expect(characters.get('今')).toEqual([{ pinyin: 'jin1', word: '今年' }])
  })
})

test('a word waits until others are so many times rarer', () => {
  const at = (charText: string, pinyinText: string) => {
    const candidate = word(charText, pinyinText, 100)
    return order(candidate, explain(candidate, known)!)
  }
  expect(at('电话', 'dian4hua4')).toBe(100)
  expect(at('电视', 'dian4shi4')).toBe(300)
  expect(at('电', 'dian4')).toBe(400)
  expect(at('朋友', 'peng2you5')).toBe(4000)
})

test('known characters come before a new one, and that before all new', () => {
  const at = (charText: string, pinyinText: string) => {
    const candidate = word(charText, pinyinText, 900)
    return order(candidate, explain(candidate, known)!)
  }
  const orders = [
    at('电话', 'dian4hua4'),
    at('电视', 'dian4shi4'),
    at('朋友', 'peng2you5'),
  ]
  expect(orders).toEqual(orders.toSorted((a, b) => a - b))
  expect(new Set(orders).size).toBe(3)
})

const NOT_OFFICIAL = 999_999

test('the level of a user is the highest one that they mostly know', () => {
  const known = (level: number, count: number) =>
    Array.from({ length: count }, () => ({ hsk: level, rank: 1 }))
  expect(levelOfUser([])).toBe(0)
  expect(levelOfUser(known(1, 147))).toBe(0)
  expect(levelOfUser([...known(1, 148), ...known(2, 101)])).toBe(1)
  expect(levelOfUser([...known(1, 280), ...known(3, 246)])).toBe(3)
  expect(levelOfUser(known(NOT_OFFICIAL, 9000))).toBe(0)
})

test('words without an official level wait if they are far below the one of the user', () => {
  const thisOne = { hsk: NOT_OFFICIAL, rank: 49 }
  expect(delayOfEasy(thisOne, 0)).toBe(1)
  expect(delayOfEasy(thisOne, 1)).toBe(1)
  expect(delayOfEasy(thisOne, 4)).toBe(27)
  expect(delayOfEasy({ hsk: NOT_OFFICIAL, rank: 6000 }, 6)).toBe(1)
  // a gap in what the syllabus teaches is worth closing
  expect(delayOfEasy({ hsk: 1, rank: 49 }, 6)).toBe(1)
})

test.each([
  ['telephone', 1000, true],
  ['Chinese (language)', 2000, true],
  ['Hollywood', 3190, false],
  ['surname Wang', 500, false],
  ['Zhejiang province (Chekiang) in east China', 2900, false],
  ['prostitute', 4000, false],
  ['grape', 6000, true],
  ['variant of 糖', 4000, false],
  ['mess cook (old)', 9000, false],
  ['(old) coroner', 9000, false],
  ['(archaic) stomach rumbling', 9000, false],
  ['erhua variant of 开花[kāi huā]', 4000, false],
  ['used in 葡萄[pú tao]', 4000, false],
  ['see you tomorrow', 4000, true],
  ['(modal particle)', 4, false],
  ['plural marker for pronouns', 160, false],
])('%s at rank %d is worth suggesting: %p', (definition, rank, expected) => {
  expect(isUseful([definition], rank)).toBe(expected)
})

test('words with a character are chosen by HSK level and frequency together', () => {
  const words = [
    { name: '如果', hsk: 3, rank: 68 },
    { name: '结果', hsk: 4, rank: 336 },
    { name: '效果', hsk: 4, rank: 1029 },
    { name: '成果', hsk: 5, rank: 2284 },
    { name: '苹果', hsk: 1, rank: 2470 },
    { name: '水果', hsk: 1, rank: 3196 },
    { name: '果子', hsk: 1, rank: 13269 },
    // not in the syllabus, so it counts as one of HSK 7 to 9
    { name: '恶果', hsk: 999_999, rank: 12_000 },
  ]
  // the lowest level first; the rare 果子 not before the very common 如果
  expect(chooseEasiest(words, 3).map(({ name }) => name)).toEqual([
    '苹果',
    '水果',
    '如果',
  ])
})
