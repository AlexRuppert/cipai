import { describe, expect, test } from 'bun:test'
import {
  explainChange,
  heardTones,
  pitches,
  withTones,
  writtenTones,
} from './tones'

const heard = (charText: string, pinyinText: string) =>
  heardTones({ charText, pinyinText })?.join('-') ?? null

describe('heard tones', () => {
  test.each([
    ['好', 'hao3', '3'],
    ['中国', 'zhong1guo2', '1-2'],
    ['女儿', 'nv3er2', '3-2'],
    ['朋友', 'peng2you5', '2-5'],
    // two third tones
    ['你好', 'ni3hao3', '2-3'],
    ['水果', 'shui3 guo3', '2-3'],
    // 不
    ['不', 'bu4', '4'],
    ['不是', 'bu4shi4', '2-4'],
    ['不同', 'bu4tong2', '4-2'],
    ['不好', 'bu4hao3', '4-3'],
    // 一
    ['一', 'yi1', '1'],
    ['一定', 'yi1ding4', '2-4'],
    ['一般', 'yi1ban1', '4-1'],
    ['一直', 'yi1zhi2', '4-2'],
    ['一起', 'yi1qi3', '4-3'],
    // only at the start of a word
    ['第一', 'di4yi1', '4-1'],
    ['统一', 'tong3yi1', '3-1'],
    // other characters with the same sound do not change
    ['部分', 'bu4fen4', '4-4'],
    ['医院', 'yi1yuan4', '1-4'],
    // the neutral tone was a third one, but the first keeps its own
    ['椅子', 'yi3zi5', '3-5'],
    ['姐姐', 'jie3jie5', '3-5'],
  ])('%s %s is heard as %s', (charText, pinyinText, expected) => {
    expect(heard(charText, pinyinText)).toBe(expected)
  })

  test.each([
    ['一月', 'yi1yue4', 'a date'],
    ['一个', 'yi1ge5', 'a weak measure word'],
    ['知道', 'zhi1dao4', 'often zhīdao'],
    ['出来', 'chu1lai2', 'often chūlai'],
    ['态度', 'tai4du5', 'often tàidù'],
    ['想想', 'xiang3xiang5', 'a repeated verb'],
    ['啊', 'a1', 'follows the mood'],
    ['吗', 'ma5', 'no tone at all'],
    ['图书馆', 'tu2shu1guan3', 'three syllables'],
    ['玩儿', 'wan2r5', 'one syllable'],
    ['T恤', 'T xu4', 'not only Hanzi'],
    ['你好', 'ni3', 'incomplete'],
  ])('%s %s is not asked: %s', (charText, pinyinText) => {
    expect(heard(charText, pinyinText)).toBeNull()
  })
})

test('pinyin is written with the tones that are heard', () => {
  expect(withTones('ni3hao3', [2, 3])).toBe('ní hǎo')
  expect(withTones('nv3er2', [3, 2])).toBe('nǚ ér')
  expect(withTones('peng2you5', [2, 5])).toBe('péng you')
  expect(writtenTones({ charText: '你好', pinyinText: 'ni3hao3' })).toEqual([
    3, 3,
  ])
})

test('a change is explained', () => {
  const explain = (charText: string, pinyinText: string) =>
    explainChange({ charText, pinyinText })
  expect(explain('你好', 'ni3hao3')).toStartWith(
    'Written nǐ hǎo, spoken ní hǎo. Of two third tones',
  )
  expect(explain('不是', 'bu4shi4')).toBe(
    'Written bù shì, spoken bú shì. Before a fourth tone, 不 is spoken bú.',
  )
  expect(explain('一起', 'yi1qi3')).toContain('yī qǐ, spoken yì qǐ')
  expect(explain('一定', 'yi1ding4')).toContain('spoken yí')
  expect(explain('中国', 'zhong1guo2')).toBeNull()
  expect(explain('知道', 'zhi1dao4')).toBeNull()
})

test('the pitch depends on the neighbor', () => {
  // the third tone rises only at the end
  expect(pitches([3])).toEqual([[2, 1, 4]])
  expect(pitches([3, 2])).toEqual([
    [2, 1, 1],
    [3, 5],
  ])
  // the neutral tone is high after a third one and low after a fourth
  expect(pitches([3, 5])[1]).toEqual([4])
  expect(pitches([4, 5])[1]).toEqual([1])
})
