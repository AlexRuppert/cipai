import type { ListeningDto } from '@/server/api/listening/listening.schema'
import { describe, expect, test } from 'bun:test'
import { toSpokenSigns } from '../speech/natural/signs'
import {
  compareNumber,
  describeMistakes,
  spellMistakes,
} from './compare-number'
import { findToneSlips, judgeSound } from './judge-sound'
import {
  isRightNumber,
  makeNumber,
  NUMBER_KINDS,
  type NumberKind,
} from './numbers'
import { readSpokenNumber } from './read-spoken-number'

describe('the digits that were misheard', () => {
  /** Wrong ones in brackets, `_` for none, and a space after a group. */
  const show = (typed: string, kind: NumberKind, ...answers: string[]) => {
    const columns = compareNumber(typed, { kind, answers })
    const row = (of: 'typed' | 'right') =>
      columns
        .map((column) => {
          const char = column[of] ?? '_'
          const gap = column.isGroupEnd ? ' ' : ''
          return (column.isRight ? char : `[${char}]`) + gap
        })
        .join('')
    return [row('typed'), row('right')]
  }
  test.each<[NumberKind, string, string[], string, string]>([
    ['large', '189223', ['187223'], '18[9] 223', '18[7] 223'],
    ['large', '18223', ['187223'], '18[_] 223', '18[7] 223'],
    ['large', '1877223', ['187223'], '18[7]7 223', '18[_]7 223'],
    ['large', '3500', ['35000'], '35 [_]00', '35 [0]00'],
    ['count', '150', ['105'], '1[5][0]', '1[0][5]'],
    ['time', '3:50', ['3:05', '15:05'], '3:[5][0]', '3:[0][5]'],
    ['time', '3:5', ['3:15', '15:15'], '3:[0]5', '3:[1]5'],
    ['time', '15:30', ['3:20', '15:20'], '15:[3]0', '15:[2]0'],
    ['time', '3', ['3:20'], '3[_][_][_]', '3[:][2][0]'],
    ['price', '12.60', ['12.5'], '12.[6]', '12.[5]'],
    ['price', '12.5', ['12'], '12[.][5]', '12[_][_]'],
    ['date', '03/05', ['3/6'], '3/[5]', '3/[6]'],
    [
      'phone',
      '13812345679',
      ['13812345678'],
      '138 1234 567[9]',
      '138 1234 567[8]',
    ],
  ])('%s: %s', (kind, typed, answers, mine, right) => {
    expect(show(typed, kind, ...answers)).toEqual([mine, right])
  })

  test('nothing is marked in a right answer', () => {
    for (const kind of NUMBER_KINDS)
      for (let i = 0; i < 200; i++) {
        const number = makeNumber(kind)
        for (const answer of number.answers)
          expect(
            compareNumber(answer, number).every(({ isRight }) => isRight),
          ).toBe(true)
      }
  })

  test('are also told in words', () => {
    const columns = compareNumber('189223', {
      kind: 'large',
      answers: ['187223'],
    })
    expect(describeMistakes(columns)).toBe('One digit is different')
    expect(spellMistakes(columns)).toBe('Place 3: 9 instead of 7')
    const short = compareNumber('18', { kind: 'count', answers: ['187'] })
    expect(describeMistakes(short)).toBe('One digit is missing')
    const whole = compareNumber('12', { kind: 'price', answers: ['12.5'] })
    expect(describeMistakes(whole)).toBe('One digit is missing')
  })
})

describe('a number that was said', () => {
  test.each([...NUMBER_KINDS])('%s is understood in Hanzi', (kind) => {
    for (let i = 0; i < 500; i++) {
      const number = makeNumber(kind)
      const read = readSpokenNumber(number.charText, kind)
      if (!read || !isRightNumber(read, number))
        throw new Error(`${number.charText}: ${read}, not ${number.shown}`)
    }
  })

  test.each<[NumberKind, string, string | null]>([
    ['large', '187223', '187223'],
    ['large', '187,223。', '187223'],
    ['large', '18万7223', '187223'],
    ['large', '十八万七千二百二十三', '187223'],
    ['large', '18.7万', '187000'],
    ['large', '三万五', '35000'],
    ['large', '三万零五', '30005'],
    ['count', '一百一', '110'],
    ['count', '三五八', '358'],
    ['count', '你好', null],
    ['price', '12块5', '12.5'],
    ['price', '¥12.50', '12.50'],
    ['price', '12.5元', '12.5'],
    ['price', '十二块五毛三分', '12.53'],
    ['price', '十二点五', '12.5'],
    ['price', '12块零5分', '12.05'],
    ['price', '二十块钱', '20'],
    ['date', '3月5日', '3/5'],
    ['date', '三月二十五号', '3/25'],
    ['time', '下午3点20分', '3:20'],
    ['time', '3:05', '3:05'],
    ['time', '差五分四点', '3:55'],
    ['time', '四点差一刻', '3:45'],
    ['time', '差5分1点', '12:55'],
    ['time', '三点一刻', '3:15'],
    ['time', '十五点二十', '15:20'],
    ['time', '两点钟', '2:00'],
    ['time', '三点半', '3:30'],
    ['phone', '138 1234 5678', '13812345678'],
    ['phone', '幺三八，一二三四，五六七八', '13812345678'],
  ])('%s: %s', (kind, transcript, typed) => {
    expect(readSpokenNumber(transcript, kind)).toBe(typed)
  })

  test('the natural voice can say all of them', () => {
    for (const kind of NUMBER_KINDS)
      for (let i = 0; i < 100; i++) {
        const { charText, pinyinText } = makeNumber(kind)
        const signs = toSpokenSigns([{ text: charText, pinyin: pinyinText }])
        if (!signs) throw new Error(charText)
      }
  })
})

describe('a word that was said', () => {
  const word = (charText: string, pinyinText: string) => ({
    id: 1,
    charText,
    pinyinText,
    definitions: [],
    isOwn: false,
  })
  const pair = {
    words: [word('会长', 'hui4zhang3'), word('会场', 'hui4chang3')],
  } as unknown as ListeningDto.Pair
  const heard = (...pinyins: string[][]) =>
    pinyins.map((one) => ({ char: '？', pinyins: one }))

  test.each([
    [
      'as asked',
      [
        ['hui4', 'kuai4'],
        ['chang2', 'zhang3'],
      ],
      'right',
    ],
    ['in other tones', [['hui2'], ['zhang1']], 'right'],
    ['as the other word', [['hui4'], ['chang3']], 'other'],
    ['as something else', [['hui4'], ['shang4']], 'else'],
    ['with too much', [['hui4'], ['zhang3'], ['le5']], 'else'],
    ['not at all', [], 'else'],
  ])('%s', (_, pinyins, verdict) => {
    expect(judgeSound(heard(...pinyins), pair, 0)).toBe(verdict as 'right')
  })

  test('its tones can be checked too', () => {
    const slips = (...pinyins: string[][]) =>
      findToneSlips(heard(...pinyins), pair.words[0])
    expect(slips(['kuai4', 'hui4'], ['chang2', 'zhang3'])).toEqual([])
    expect(slips(['hui4'], ['zhang1'])).toEqual([
      { expected: 'zhang3', heard: 'zhang1' },
    ])
    expect(slips(['hui2'], ['zhang1'])).toHaveLength(2)
    // as written, and as third tones are spoken together
    const hello = word('你好', 'ni3hao3')
    expect(findToneSlips(heard(['ni3'], ['hao3']), hello)).toEqual([])
    expect(findToneSlips(heard(['ni2'], ['hao3']), hello)).toEqual([])
    expect(findToneSlips(heard(['ni4'], ['hao3']), hello)).toHaveLength(1)
  })
})
