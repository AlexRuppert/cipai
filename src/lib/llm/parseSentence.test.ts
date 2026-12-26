import { expect, test } from 'bun:test'
import { parseSentence } from './parseSentence'

const sentence = '他把书放在桌子上了。'
const translation = 'He put the book on the table.'

test('a complete answer is kept, without spaces around it', () => {
  expect(
    parseSentence(
      {
        translation: ` ${translation} `,
        grammar: [{ pattern: '把 + object + verb', explanation: 'What happens' }],
        words: [{ word: '上', meaning: 'on, not "up"' }],
      },
      sentence,
    ),
  ).toEqual({
    translation,
    grammar: [{ pattern: '把 + object + verb', explanation: 'What happens' }],
    words: [{ word: '上', meaning: 'on, not "up"' }],
  })
})

test('unusable parts are dropped, also words that are not in the sentence', () => {
  expect(
    parseSentence(
      {
        translation,
        grammar: [{ pattern: '把' }, null, 'x'],
        words: [
          { word: '猫', meaning: 'cat' },
          { word: ' ', meaning: 'nothing' },
          { word: '书', meaning: 1 },
        ],
      },
      sentence,
    ),
  ).toEqual({ translation })
  expect(
    parseSentence({ translation, grammar: 'none', words: {} }, sentence),
  ).toEqual({ translation })
})

test('more than was asked for is cut off', () => {
  const answer = parseSentence(
    {
      translation,
      grammar: Array(5).fill({ pattern: '把', explanation: 'x' }),
      words: Array(5).fill({ word: '书', meaning: 'x' }),
    },
    sentence,
  )
  expect(answer.grammar).toHaveLength(2)
  expect(answer.words).toHaveLength(3)
})

test('an answer without a translation is refused', () => {
  const useless = [null, [], 'text', {}, { translation: ' ' }, { grammar: [] }]
  for (const response of useless)
    expect(() => parseSentence(response, sentence)).toThrow('unexpected format')
})
