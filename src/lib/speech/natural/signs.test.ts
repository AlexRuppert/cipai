import { readWords } from '@/lib/grammar/grammar'
import { expect, test } from 'bun:test'
import { cutSigns, toSigns, toSpokenSigns } from './signs'
import { toSentenceTones } from './sentence-tones'

const read = (marked: string) => toSpokenSigns(readWords(marked))

test('writes syllables as Kokoro reads them', () => {
  const expected: Record<string, string> = {
    hang: 'ㄏㄤ',
    xing: 'ㄒ应',
    zhi: 'ㄓ十',
    zi: 'ㄗㄭ',
    yi: 'ㄧ',
    yue: '月',
    you: '又',
    wu: 'ㄨ',
    wei: '为',
    nü: 'ㄋㄩ',
    ju: 'ㄐㄩ',
    xue: 'ㄒ月',
    quan: 'ㄑ元',
    liu: 'ㄌ又',
    gui: 'ㄍ为',
    lun: 'ㄌ文',
    er: 'ㄦ',
  }
  for (const [syllable, signs] of Object.entries(expected))
    expect(toSigns(syllable)).toBe(signs)
  expect(toSigns('xyz')).toBeNull()
})

test('takes the reading from the pinyin', () => {
  expect(read('行|hang2')).toBe('ㄏㄤ2')
  expect(read('行|xing2')).toBe('ㄒ应2')
  expect(read('你好|ni3hao3')).toBe('ㄋㄧ2ㄏㄠ3')
  expect(read('女儿|nv3er2')).toBe('ㄋㄩ3ㄦ2')
})

test('keeps words apart and the punctuation between them', () => {
  expect(read('去|qu4 银行|yin2hang2 ， “ 好|hao3 ” 。')).toBe(
    'ㄑㄩ4/阴2ㄏㄤ2, ㄏㄠ3.',
  )
  expect(read('一不做，二不休|yi1bu4zuo4er4bu4xiu1')).toContain(', ')
})

test('joins 儿 with the syllable before', () => {
  expect(read('哪儿|na3r5')).toBe('ㄋㄚR3')
  expect(read('一点儿|yi1dian3r5')).toBe('ㄧ4ㄉ言R3')
})

test('reads numbers', () => {
  expect(read('2 个|ge4')).toBe(read('两|liang3 个|ge4'))
  expect(read('2024 年|nian2')).toBe('ㄦ4ㄌ应2ㄦ4ㄙㄭ4/ㄋ言2')
})

test.each([
  ['Latin letters', '用|yong4 iPhone'],
  ['a word with letters', 'T恤|t1xu4'],
  ['a missing reading', '好|hao3 㗂|'],
  ['a syllable that Kokoro does not know', '㗂|xx5'],
  ['too few syllables', '银行|yin2'],
  ['nothing to read', '……'],
])('gives up on %s', (_, marked) => {
  expect(read(marked)).toBeNull()
})

/** Tones as spoken, one digit for each syllable. */
const tones = (marked: string) =>
  toSentenceTones([readWords(marked)].flat())
    .flat()
    .join('')

test.each([
  ['一|yi1 张|zhang1 桌子|zhuo1zi5', '4115'],
  ['一|yi1 个|ge4 人|ren2', '242'],
  ['一|yi1 个|ge5 人|ren2', '252'],
  ['第|di4 一|yi1 名|ming2', '412'],
  ['第一|di4yi1 名|ming2', '412'],
  ['十|shi2 一|yi1 个|ge4', '214'],
  ['一|yi1 月|yue4', '14'],
  ['一|yi1 百|bai3', '43'],
  ['统一|tong3yi1 价格|jia4ge2', '3142'],
  ['看|kan4 一|yi1 看|kan4', '454'],
  ['我们|wo3men5 不|bu4 去|qu4', '3524'],
  ['不|bu4 来|lai2', '42'],
  ['不|bu4 一定|yi1ding4', '424'],
])('一 and 不 follow the next syllable: %s', (marked, expected) => {
  expect(tones(marked)).toBe(expected)
})

test.each([
  ['我|wo3 很|hen3 好|hao3', '223'],
  ['展览馆|zhan3lan3guan3', '223'],
  ['老虎|lao3hu3', '23'],
  ['我|wo3 也|ye3 想|xiang3 买|mai3 酒|jiu3', '22323'],
  ['我|wo3 喜欢|xi3huan5', '235'],
])('third tones in a row change: %s', (marked, expected) => {
  expect(tones(marked)).toBe(expected)
})

test('cuts long texts at their pauses, with a short beginning', () => {
  const clause = (syllables: number) =>
    Array.from({ length: syllables }, () => 'ㄇㄚ1').join('/')
  expect(cutSigns(clause(20))).toEqual([clause(20)])
  expect(cutSigns(`${clause(4)}, ${clause(5)}. ${clause(9)}.`)).toEqual([
    `${clause(4)}, ${clause(5)}.`,
    `${clause(9)}.`,
  ])
  const long = cutSigns(`${clause(200)}.`)
  expect(long).toHaveLength(3)
  expect(long.join('/')).toBe(`${clause(200)}.`)
})
