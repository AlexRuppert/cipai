import { expect, test } from 'bun:test'
import {
  meaningOf,
  toneOptions,
  triesFor,
  type Introduction,
} from './introduction'
import type { ReviewItem } from './review'

const word = (charText: string, pinyinText: string) => ({
  charText,
  pinyinText,
})
const service = (introduction?: Partial<Introduction>) =>
  ({
    flashcard: {
      phrase: {
        ...word('服务', 'fu2wu4'),
        definitions: ['to serve', 'service', 'CL:項|项[xiang4]'],
      },
    },
    introduction,
  }) as unknown as ReviewItem

test('a word is tried from easy to hard, its new characters in between', () => {
  const tries = triesFor(
    service({
      wrongMeanings: [['to run', 'to flee', 'third'], ['tree'], ['blue']],
      characters: [
        {
          char: '服',
          pinyin: 'fu2',
          parts: [
            { char: '月', definition: 'moon' },
            { char: '又', definition: 'again' },
          ],
          wrongParts: ['口', '木'],
          lookalikes: ['报', '朋', '股'],
        },
        {
          char: '务',
          pinyin: 'wu4',
          parts: [],
          wrongParts: [],
          lookalikes: ['条', '各', '备'],
        },
      ],
    }),
  )
  expect(tries).toMatchObject([
    {
      kind: 'meaning',
      right: 'to serve; service',
      wrong: ['to run; to flee', 'tree', 'blue'],
    },
    { kind: 'build', right: '服', parts: ['月', '又'], wrong: ['口', '木'] },
    { kind: 'find', right: '务', wrong: ['条', '各', '备'] },
    { kind: 'tones', right: 'fú wù' },
  ])
})

test('a meaning leaves out rare uses, unless there is nothing else', () => {
  expect(meaningOf(['cat', '(dialect) to hide oneself', '(coll.) modem'])).toBe(
    'cat',
  )
  expect(meaningOf(['(old) mandarin'])).toBe('(old) mandarin')
})

test('without anything from the server, only the tones are asked', () => {
  expect(triesFor(service()).map(({ kind }) => kind)).toEqual(['tones'])
})

test('every tone is offered for a single syllable', () => {
  const { right, wrong } = toneOptions(word('书', 'shu1'))!
  expect([right, ...wrong].toSorted()).toEqual(
    ['shū', 'shú', 'shǔ', 'shù'].toSorted(),
  )
})

test('each tone of two syllables is there twice, so that none stands out', () => {
  for (let i = 0; i < 50; i++) {
    const { right, wrong } = toneOptions(word('服务', 'fu2wu4'))!
    const options = [right, ...wrong]
    expect(new Set(options).size).toBe(4)
    for (const place of [0, 1]) {
      const syllables = options.map((option) => option.split(' ')[place])
      expect(new Set(syllables).size).toBe(2)
    }
  }
})

test('the way a word is spoken is never offered as wrong', () => {
  for (let i = 0; i < 50; i++) {
    expect(toneOptions(word('你好', 'ni3hao3'))!.wrong.join()).not.toContain(
      'ní',
    )
    for (const option of toneOptions(word('不对', 'bu4dui4'))!.wrong)
      expect(option).toStartWith('bù ')
  }
})

test('a neutral tone stays, and what has no clear tones is not asked', () => {
  const { wrong } = toneOptions(word('妈妈', 'ma1ma5'))!
  expect(wrong).toEqual(['má ma', 'mǎ ma', 'mà ma'])
  expect(toneOptions(word('的', 'de5'))).toBeNull()
  expect(toneOptions(word('一点儿', 'yi4dian3r5'))).toBeNull()
  expect(toneOptions(word('我不知道啊', 'wo3bu4zhi1dao4a5'))).toBeNull()
})
