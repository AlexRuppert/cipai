import { expect, test } from 'bun:test'
import { closeJson } from './close-json'
import { parseTextHelp, prepareRequest } from './parseTextHelp'

const text = '李明还没还我钱。他说：“好！我明天去。”\n我把书放在这儿了。'
const first = {
  zh: '李明还没还我钱。',
  parts: [
    ['李明', 'Li Ming'],
    ['还没还', 'has not returned'],
    ['我钱', 'my money'],
  ],
  translation: 'Li Ming still has not paid me back.',
  readings: [
    ['还', 'hai2'],
    ['还', 'huán'],
    ['还', 'Huan2'],
  ],
}
const last = {
  zh: '我把书放在这儿了。',
  parts: [
    ['我', 'I'],
    ['把书', 'the book'],
    ['放在这儿了', 'put here'],
  ],
  translation: 'I put the book here.',
  grammar: [{ point: 'ba-place', at: ['把', '放在', '猫'], explanation: 'x' }],
}
const sentencesIn = (response: unknown) =>
  parseTextHelp(response, text).explanations.map(({ sentence }) => sentence)

test('keeps the help for each sentence', () => {
  const { explanations } = parseTextHelp({ sentences: [first, last] }, text)
  expect(explanations).toMatchObject([
    {
      sentence: first.zh,
      explanation: {
        readings: [
          { word: '还', pinyin: 'hai2' },
          { word: '还', pinyin: 'huan2' },
        ],
      },
    },
    {
      sentence: last.zh,
      explanation: { grammar: [{ point: 'ba-place', at: ['把', '放在'] }] },
    },
  ])
})

test('takes sentences that AI joined as one, also if it changed the quotes', () => {
  const quote = {
    zh: '他说："好！我明天去。"',
    parts: [
      ['他说', 'he says'],
      ['好', 'good'],
      ['我明天去', 'I go tomorrow'],
    ],
    translation: 'He says: "Good! I will go tomorrow."',
  }
  expect(sentencesIn({ sentences: [first, quote, last] })).toEqual([
    first.zh,
    '他说：“好！我明天去。”',
    last.zh,
  ])
})

test('drops only what is unusable', () => {
  expect(parseTextHelp(null, text)).toEqual({
    help: { words: [] },
    explanations: [],
  })
  const foreign = { ...last, zh: '猫来了。', parts: [['猫', 'cat']] }
  const empty = { ...first, translation: '' }
  expect(sentencesIn({ sentences: [empty, 3, foreign, last] })).toEqual([
    last.zh,
  ])
  const { help } = parseTextHelp(
    {
      words: [
        { word: '猫', here: 'cat' },
        { word: '书' },
        { word: '钱', key: true, literal: 'money', versus: ['钱', 'same'] },
        { word: '明天', literal: 'bright + day' },
      ],
      names: [['李明', 'a friend'], ['王明', 'nobody'], 'x'],
    },
    text,
  )
  expect(help).toEqual({
    words: [
      { word: '钱', isKey: true },
      { word: '明天', literal: 'bright + day' },
    ],
    names: [{ name: '李明', who: 'a friend' }],
  })
})

test('uses what was complete in an answer that was cut off', () => {
  const answer = JSON.stringify({ text, sentences: [first, last] })
  for (let length = answer.length - 1; length > text.length + 20; length -= 7) {
    const response = JSON.parse(closeJson(answer.slice(0, length)))
    expect(response.text).toBe(text)
    const found = sentencesIn(response)
    expect([first.zh, last.zh].slice(0, found.length)).toEqual(found)
  }
})

test('sends only words of these sentences', () => {
  expect(
    prepareRequest(['我把书放在这儿了。'], { new: ['书', '猫'], learning: [] }, 3),
  ).toEqual({
    sentences: ['我把书放在这儿了。'],
    new: '书',
    learning: '',
    keyWords: 3,
  })
})
