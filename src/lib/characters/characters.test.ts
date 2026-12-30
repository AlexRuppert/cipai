import { describe, expect, test } from 'bun:test'
import { collectCharacters } from '../suggestions/shared-characters'
import { findLookalikes } from './lookalikes'
import { findOtherReadings } from './other-readings'
import {
  collectOwn,
  countCommon,
  mainDefinitions,
  type OwnWord,
} from './overview'

let nextId = 1
const word = (
  charText: string,
  pinyinText: string,
  isKnown = true,
  isReviewed = isKnown,
): OwnWord => ({ id: nextId++, charText, pinyinText, isKnown, isReviewed })

describe('a character known with another reading', () => {
  const known = collectCharacters([
    word('银行', 'yin2hang2'),
    word('学生', 'xue2sheng5'),
    word('一点儿', 'yi1dian3r5'),
  ])

  test('is found with the word it is known from', () => {
    expect(
      findOtherReadings({ charText: '行', pinyinText: 'xing2' }, known),
    ).toEqual([{ char: '行', here: 'xing2', known: 'hang2', word: '银行' }])
  })

  test('is not one that is known in this reading, or not at all', () => {
    const find = (charText: string, pinyinText: string) =>
      findOtherReadings({ charText, pinyinText }, known)
    expect(find('行业', 'hang2ye4')).toEqual([])
    // the neutral tone fits every other
    expect(find('生日', 'sheng1ri4')).toEqual([])
    expect(find('儿子', 'er2zi5')).toEqual([])
  })

  test('is named once, also with two readings that are known', () => {
    const both = collectCharacters([
      word('银行', 'yin2hang2'),
      word('行人', 'xing2ren2'),
    ])
    const find = (charText: string, pinyinText: string) =>
      findOtherReadings({ charText, pinyinText }, both)
    expect(find('行', 'xing2')).toEqual([])
    expect(find('行行', 'heng2heng2')).toHaveLength(1)
  })
})

describe('the characters of the library', () => {
  test('are known with one known reading, and keep the others', () => {
    const bank = word('银行', 'yin2hang2')
    const walker = word('行人', 'xing2ren2', false, true)
    const own = collectOwn([walker, bank])
    expect(own.find(({ char }) => char === '行')).toEqual({
      char: '行',
      isKnown: true,
      isReviewed: true,
      readings: [
        { pinyin: 'hang2', isKnown: true, wordIds: [bank.id] },
        { pinyin: 'xing2', isKnown: false, wordIds: [walker.id] },
      ],
    })
    expect(own.find(({ char }) => char === '人')?.isKnown).toBe(false)
  })

  test('have the full tone, and words before sentences', () => {
    const sentence = word('他是一个学生', 'ta1shi4yi1ge4xue2sheng5')
    const student = word('学生', 'xue2sheng5')
    const birthday = word('生日', 'sheng1ri4')
    const own = collectOwn([sentence, student, birthday])
    expect(own.find(({ char }) => char === '生')?.readings).toEqual([
      {
        pinyin: 'sheng1',
        isKnown: true,
        wordIds: [student.id, birthday.id, sentence.id],
      },
    ])
  })

  test('are compared with the most common ones, further with each step', () => {
    const common = Array.from({ length: 400 }, (_, i) =>
      String.fromCodePoint(0x4e00 + i),
    )
    expect(countCommon(common, new Set(common.slice(0, 40)))).toEqual({
      known: 40,
      of: 100,
    })
    expect(countCommon(common, new Set(common.slice(50, 200)))).toEqual({
      known: 150,
      of: 250,
    })
    expect(countCommon([], new Set())).toEqual({ known: 0, of: 0 })
  })

  test('are explained without references, unless there is nothing else', () => {
    expect(
      mainDefinitions(['surname Xing', 'to walk', 'old variant of 形[xing2]']),
    ).toEqual(['to walk'])
    expect(
      mainDefinitions(['(old) to sail', 'see you later', 'Taiwan pr. [xíng]']),
    ).toEqual(['see you later'])
    expect(mainDefinitions(['see 的士[di1 shi4]'])).toHaveLength(1)
  })
})

describe('lookalikes', () => {
  const parts = new Map([
    ['请', ['讠', '青']],
    ['情', ['忄', '青']],
    ['清', ['氵', '青']],
    ['说', ['讠', '兑']],
    ['话', ['讠', '舌']],
    ['语', ['讠', '吾']],
    ['未', ['一', '木']],
    ['末', ['一', '木']],
  ])
  const pool = [...parts.keys(), '猫']
  const find = (char: string) => findLookalikes([char], pool, parts).get(char)

  test('share a part, the rarer the better', () => {
    expect(find('请')?.slice(0, 2)).toEqual(['情', '清'])
    expect(find('清')?.toSorted()).toEqual(['情', '请'].toSorted())
  })

  test('are also simple shapes without telling parts', () => {
    expect(find('未')).toEqual(['末'])
    // only what is common or the user's own
    expect(find('己')).toBeUndefined()
    expect(find('猫')).toBeUndefined()
  })
})
