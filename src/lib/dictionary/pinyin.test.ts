import { describe, expect, test } from 'bun:test'
import {
  convertPinyinToToneMarks,
  normalizePinyin,
  removePinyinToneMarks,
  toSearchPinyin,
} from './pinyin'

describe('normalizePinyin', () => {
  test.each([
    ['nu:3er2', 'nv3er2'],
    ['lu:4', 'lv4'],
    ['lu:e4', 'lve4'],
    ['Lu:3 you2', 'lv3you2'],
    ['nǚ ér', 'nv3er2'],
    ['nv3er2', 'nv3er2'],
    ['dou4fu5', 'dou4fu5'],
  ])('%s becomes %s', (input, expected) => {
    expect(normalizePinyin(input)).toBe(expected)
  })

  test('keeps ü apart from u without tones', () => {
    expect(removePinyinToneMarks('lu:3you2')).toBe('lvyou')
  })
})

test.each([
  ['zhe4r5', 'zhèr'],
  ['wan2r5', 'wánr'],
  ['r5', 'r'],
  ['er2zi5', 'érzi'],
])('%s is shown as %s', (pinyin, shown) => {
  expect(convertPinyinToToneMarks(pinyin)).toBe(shown)
})

describe('toSearchPinyin', () => {
  test.each(['lvyou', 'lüyou', 'lu:you', 'LV you'])(
    '%s has no tones',
    (query) => {
      expect(toSearchPinyin(query)).toEqual({
        pinyin: 'lvyou',
        hasTones: false,
      })
    },
  )

  test.each(['lv3you2', 'lǚ yóu', 'lu:3 you2'])('%s has tones', (query) => {
    expect(toSearchPinyin(query)).toEqual({ pinyin: 'lv3you2', hasTones: true })
  })
})
