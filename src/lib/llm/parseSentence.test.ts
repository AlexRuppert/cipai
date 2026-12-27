import { describe, expect, test } from 'bun:test'
import { parseSentence, sentenceInput } from './parseSentence'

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

const grammarOf = (...grammar: object[]) =>
  parseSentence({ translation, grammar }, sentence).grammar

test('a grammar point is kept only if the catalogue has it, with its own pattern', () => {
  const item = { pattern: 'x + y', explanation: 'x' }
  expect(grammarOf({ explanation: 'x', point: 'ba' })).toEqual([
    {
      pattern: '把 + object + verb + result/了',
      explanation: 'x',
      point: 'ba',
    },
  ])
  expect(grammarOf({ ...item, point: 'made-up' })).toEqual([item])
  expect(grammarOf({ explanation: 'x', point: 'made-up' })).toBeUndefined()
})

test('what everyone knows is dropped, although it was not asked for', () => {
  expect(grammarOf({ explanation: 'x', point: 'le-completed' })).toBeUndefined()
})

test('only grammar that could be in the sentence and is worth it is offered', () => {
  const { points } = sentenceInput(sentence)
  expect(points).toMatchObject({ 'ba-place': '把 + object + verb + 在/到 + place' })
  for (const id of ['le-completed', 'bei', 'shi', 'yijing'])
    expect(points).not.toHaveProperty(id)
  expect(sentenceInput('她比我高。').points).toHaveProperty('bi')
})

describe('the parts', () => {
  const partsOf = (parts: unknown) =>
    parseSentence({ translation, parts }, sentence).parts

  test('are kept in the order of the sentence', () => {
    expect(
      partsOf([
        ['他', 'he'],
        [' 把书 ', ' the book '],
        ['猫', 'not in the sentence'],
        ['放在桌子上了', 'put on the table'],
        ['他', 'not after the others'],
        ['书'],
        'x',
      ]),
    ).toEqual([
      { text: '他', meaning: 'he' },
      { text: '把书', meaning: 'the book' },
      { text: '放在桌子上了', meaning: 'put on the table' },
    ])
  })

  test('are dropped if they say little about the sentence', () => {
    for (const parts of [
      undefined,
      {},
      [[sentence, translation]],
      [
        ['他', 'he'],
        ['书', 'book'],
      ],
    ])
      expect(partsOf(parts)).toBeUndefined()
  })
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
