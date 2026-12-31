import { expect, test } from 'bun:test'
import {
  canBePinyin,
  correct,
  formsOf,
  isPinyinWord,
  simplify,
  singularOf,
  withUmlaut,
} from './search-forms'

test.each([
  ['shoes', 'shoe'],
  ['Running shoes', 'running shoe'],
  ['cities', 'city'],
  ['boxes', 'box'],
  ['glasses', 'glass'],
  ['apples', 'apple'],
  ['this', null],
  ['his', null],
  ['bus', null],
  ['glass', null],
  ['shoe', null],
  ['鞋', null],
])('the singular of %s is %p', (query, expected) => {
  expect(singularOf(query)).toBe(expected)
})

const textsOf = (query: string) => formsOf(query).map(({ text }) => text)

test.each([
  ['went', 'go'],
  ['went home', 'go home'],
  ['children', 'child'],
  ['running', 'run'],
  ['writing', 'write'],
  ['studied', 'study'],
  ['stopped', 'stop'],
  ['bigger', 'big'],
  ['easily', 'easy'],
  ['quickly', 'quick'],
  ['fridge', 'refrigerator'],
  ['fridges', 'refrigerator'],
])('"%s" also finds "%s"', (query, expected) => {
  const [first, ...others] = formsOf(query)
  expect(first).toEqual({ text: query, penalty: 0 })
  expect(others.map(({ text }) => text)).toContain(expected)
})

test('other words stay as they are', () => {
  for (const word of ['evening', 'red', 'king', 'bus', 'water', '', '鞋'])
    expect(textsOf(word).filter((text) => text !== word)).toEqual(
      word === 'water' ? ['wat', 'wate'] : [],
    )
  expect(textsOf('to eat')).toEqual(['eat'])
})

test.each([
  ['hao', true],
  ['zhongg', true],
  ['xian', true],
  ['zh', true],
  ['wanr', true],
  ['zenmeyang', true],
  ['tomorrow', false],
  ['beautiful', false],
  ['restaurant', false],
  ['good', false],
  ['', false],
])('%s can be pinyin: %p', (letters, expected) => {
  expect(canBePinyin(letters)).toBe(expected)
})

test('whole syllables are told from English', () => {
  for (const word of ['duo', 'shao', 'xian', 'women'])
    expect(isPinyinWord(word)).toBe(true)
  for (const word of ['learn', 'sad', 'zhongg', 'basketball'])
    expect(isPinyinWord(word)).toBe(false)
})

test('u can be meant as ü, but only where that exists', () => {
  expect(withUmlaut('nuer')).toBe('nver')
  expect(withUmlaut('lu3xing2')).toBe('lv3xing2')
  expect(withUmlaut('luan')).toBeNull()
  expect(withUmlaut('shu')).toBeNull()
})

test('traditional characters are simplified', () => {
  expect(simplify('學習')).toBe('学习')
  expect(simplify('学习')).toBeNull()
})

const KNOWN = [
  ['restaurant', 90],
  ['restraint', 20],
  ['friend', 80],
  ['fiend', 2],
  ['color', 150],
  ['cat', 60],
].map(([term, count]) => ({ term: String(term), count: Number(count) }))

test.each([
  ['restaraunt', 'restaurant'],
  ['freind', 'friend'],
  ['colour', 'color'],
  ['cst', null],
  ['elephant', null],
])('%s is corrected to %p', (word, expected) => {
  expect(correct(word, KNOWN)).toBe(expected)
})
