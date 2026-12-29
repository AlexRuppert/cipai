import { describe, expect, test } from 'bun:test'
import { explainRequest, parseExplanation } from './parseExplanation'

const word = {
  charText: '知道',
  pinyinText: 'zhi1dao4',
  definitions: ['to know', 'to be aware of', 'third', 'fourth'],
}
// an answer that the AI really gave, shortened
const answer = {
  usage: 'Used for facts or information you have learned.',
  similar: [
    {
      charText: '认识',
      pinyinToneNumbersText: 'ren4shi5',
      difference: '认识 is knowing a person or place.',
    },
  ],
  example: {
    sentence: '你知道他叫什么名字吗？',
    pinyinToneNumbersText: 'ni3 zhi1dao4 ta1 jiao4 shen2me5 ming2zi5 ma5?',
    translation: 'Do you know what his name is?',
  },
}

test('sends only what is needed', () => {
  expect(explainRequest(word)).toEqual({
    word: '知道',
    pinyin: 'zhi1dao4',
    meanings: ['1: to know', '2: to be aware of', '3: third', '4: fourth'],
    missing: ['example', 'measureWord', 'main'],
  })
  const example = { charText: '好', pinyinText: 'hao3', translation: 'good' }
  expect(
    explainRequest({
      ...word,
      definitions: ['to know'],
      example,
      measureWord: '个',
    }),
  ).toMatchObject({ meanings: ['to know'], missing: [] })
})

describe('parseExplanation', () => {
  test('reads a complete answer', () => {
    const { explanation, example } = parseExplanation(answer, word)
    expect(explanation).toEqual({
      usage: answer.usage,
      similar: [
        {
          charText: '认识',
          pinyinText: 'ren4shi5',
          difference: '认识 is knowing a person or place.',
        },
      ],
    })
    expect(example?.pinyinText).toBe(
      'ni3zhi1dao4ta1jiao4shen2me5ming2zi5ma5',
    )
  })

  test('reads which meanings to learn first', () => {
    const read = (main: unknown, definitions = word.definitions) =>
      parseExplanation({ usage: 'x', main }, { ...word, definitions })
        .explanation.mainMeanings
    expect(read([4, 1])).toEqual(['fourth', 'to know'])
    expect(read([2, 2, 0, 9, 'x', null, 1, 3, 4])).toEqual([
      'to be aware of',
      'to know',
      'third',
    ])
    for (const none of [undefined, [], [9], 1])
      expect(read(none)).toBeUndefined()
    expect(read([1], ['only', 'two'])).toBeUndefined()
  })

  test('drops what is malformed or was not asked for', () => {
    const [similar] = answer.similar
    const result = parseExplanation(
      {
        ...answer,
        similar: [null, { ...similar, charText: '知道' }, { charText: '认' }],
        measureWord: 'none',
      },
      { ...word, example: { charText: '好', pinyinText: '', translation: '' } },
    )
    expect(result).toEqual({ explanation: { usage: answer.usage } })
  })

  test.each([[null], ['text'], [[]], [{}], [{ usage: ' ' }], [{ similar: [] }]])(
    'rejects %j',
    (response) => {
      expect(() => parseExplanation(response, word)).toThrow(
        'unexpected format',
      )
    },
  )
})
