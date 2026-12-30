import { describe, expect, test } from 'bun:test'
import {
  convertPinyinToToneMarks,
  normalizePinyin,
  removePinyinToneMarks,
  syllableEnds,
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
      expect(toSearchPinyin(query)).toMatchObject({
        pinyin: 'lvyou',
        hasTones: false,
      })
    },
  )

  test.each(['lv3you2', 'lǚ yóu', 'lu:3 you2'])('%s has tones', (query) => {
    expect(toSearchPinyin(query)).toMatchObject({
      pinyin: 'lv3you2',
      hasTones: true,
    })
  })

  test('knows where syllables end if that was typed', () => {
    const endsOf = (query: string) => toSearchPinyin(query).ends
    for (const query of ["xi'an", 'xi’an', 'xi an', ' Xi  An '])
      expect(endsOf(query)).toEqual([2])
    expect(endsOf('nü er')).toEqual([2])
    expect(endsOf('wo men de')).toEqual([2, 5])
    expect(endsOf('xian')).toEqual([])
    // the tones say it already
    expect(endsOf('xi1 an1')).toEqual([])
    expect(syllableEnds('xi1an1')).toEqual([2, 4])
  })
})
