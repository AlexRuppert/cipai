import { expect, test } from 'bun:test'
import { parseWordFamily } from './parseWordFamily'

const word = (charText: string, pinyin: string, literal: unknown = 'x') => ({
  charText,
  pinyinToneNumbersText: pinyin,
  literal,
})
const row = { char: '行', pinyin: 'hang2' }
const bank = word('银行', 'yin2 hang2', ' silver firm ')
const trade = word('行业', 'hang2ye4', 'line of trade')

test('keeps only words with the character in this reading', () => {
  expect(
    parseWordFamily(
      {
        meaning: ' A row or line of business ',
        words: [
          bank,
          word('行', 'hang2'),
          word('行人', 'xing2ren2'),
          word('银河', 'yin2he2'),
          word('同行', 'tong2hang2', null),
          'text',
          bank,
          trade,
        ],
      },
      row,
    ),
  ).toEqual({
    meaning: 'A row or line of business',
    words: [
      { charText: '银行', pinyinText: 'yin2hang2', literal: 'silver firm' },
      { charText: '行业', pinyinText: 'hang2ye4', literal: 'line of trade' },
    ],
  })
})

test('accepts the neutral tone and takes at most four words', () => {
  const words = ['学生', '医生', '先生', '花生', '女生'].map((text) =>
    word(text, `${text === '学生' ? 'xue2' : 'yi1'}sheng5`),
  )
  const family = parseWordFamily(
    { meaning: 'x', words },
    { char: '生', pinyin: 'sheng1' },
  )
  expect(family.words.map(({ charText }) => charText)).toEqual([
    '学生',
    '医生',
    '先生',
    '花生',
  ])
})

test.each([
  [null],
  [{ words: [bank, trade] }],
  [{ meaning: ' ', words: [bank, trade] }],
  [{ meaning: 'x'.repeat(201), words: [bank, trade] }],
  [{ meaning: 'x', words: 'text' }],
  [{ meaning: 'x', words: [bank] }],
  [{ meaning: 'x', words: [bank, word('行人', 'xing2ren2')] }],
])('rejects %j', (response) => {
  expect(() => parseWordFamily(response, row)).toThrow('unexpected format')
})
