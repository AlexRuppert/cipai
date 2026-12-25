import { expect, test } from 'bun:test'
import { parseComparison } from './parseComparison'

const words = [
  { charText: '看', pinyinText: 'kan4' },
  { charText: '见', pinyinText: 'jian4' },
]
const answer = {
  difference: '看 is an action, 见 its result.',
  words: [
    { charText: '见', use: 'For seeing as a result.', example: 'text' },
    {
      charText: '看',
      use: 'For looking on purpose.',
      example: {
        sentence: '我在看书。',
        pinyinToneNumbersText: 'wo3 zai4 kan4 shu1.',
        translation: 'I am reading a book.',
      },
    },
  ],
}

test('keeps the order of the words and drops unusable examples', () => {
  expect(parseComparison(answer, words)).toEqual({
    difference: answer.difference,
    words: [
      {
        ...words[0],
        use: 'For looking on purpose.',
        example: {
          charText: '我在看书。',
          pinyinText: 'wo3zai4kan4shu1',
          translation: 'I am reading a book.',
        },
      },
      { ...words[1], use: 'For seeing as a result.' },
    ],
  })
})

test('tells two readings of the same Hanzi apart by their order', () => {
  const readings = [
    { charText: '长', pinyinText: 'chang2' },
    { charText: '长', pinyinText: 'zhang3' },
  ]
  const result = parseComparison(
    {
      difference: 'x',
      words: [
        { charText: '长', use: 'long' },
        { charText: '长', use: 'to grow' },
      ],
    },
    readings,
  )
  expect(result.words.map(({ use }) => use)).toEqual(['long', 'to grow'])
})

test.each([
  [null],
  [[]],
  [{ difference: 'x' }],
  [{ ...answer, difference: '' }],
  [{ ...answer, words: answer.words.slice(1) }],
  [{ ...answer, words: [answer.words[0], { charText: '看' }] }],
])('rejects %j', (response) => {
  expect(() => parseComparison(response, words)).toThrow('unexpected format')
})
