import { markOf, placesOf } from '@/lib/grammar/marked-places'
import { describe, expect, test } from 'bun:test'
import {
  countPatterns,
  findExpressions,
  findNames,
  findPatterns,
  findReadings,
  isSpecialHere,
  sentencesWith,
} from './helped-text'
import { wordOf } from './reading'
import { joinTokens, tokenRanges } from './sentences'
import { fitHelp, keyWordsPerBlock, mergeHelp, toBlocks } from './text-help'
import { wordsToPrepare } from './words-to-prepare'

const tokens = [
  '李明',
  '还',
  '没',
  '还',
  '钱',
  '。',
  '他',
  '把',
  '书',
  '放',
  '在',
  '这儿',
  '。',
  '好',
  '！',
  '走',
  '。',
].map((text) => ({ text }))
const text = joinTokens(tokens)
const ranges = tokenRanges(tokens)
const explained = (more = {}) => ({ translation: 'x', ...more })

test('sentences that were explained together are one', () => {
  const sentences = sentencesWith(
    text,
    new Map([
      ['好！走。', explained()],
      // does not end where a sentence ends
      ['他把书', explained()],
    ]),
  )
  expect(
    sentences.map((sentence) => [sentence.text, sentence.needsHelp]),
  ).toEqual([
    ['李明还没还钱。', true],
    ['他把书放在这儿。', true],
    ['好！走。', false],
  ])
})

test('readings, names and patterns are found at their words', () => {
  const sentences = sentencesWith(
    text,
    new Map([
      [
        '李明还没还钱。',
        explained({
          readings: [
            { word: '还', pinyin: 'hai2' },
            { word: '还', pinyin: 'huan2' },
          ],
        }),
      ],
      [
        '他把书放在这儿。',
        explained({
          grammar: [{ pattern: 'x', explanation: 'y', at: ['把', '放在'] }],
        }),
      ],
    ]),
  )
  expect([...findReadings(sentences, tokens, ranges)]).toEqual([
    [1, 'hai2'],
    [3, 'huan2'],
  ])
  expect([...findPatterns(sentences, ranges).keys()]).toEqual([7, 9, 10])
  const names = [
    { name: '李明', who: 'a friend' },
    { name: '王明', who: 'nobody' },
  ]
  expect([...findNames(text, names, ranges).keys()]).toEqual([0])
})

test('an expression is found at all of its words, wherever its sentence has it', () => {
  const words = [
    { word: '放在', meaning: 'put on' },
    { word: '还', meaning: 'not in this sentence' },
  ]
  const sentences = sentencesWith(
    text,
    new Map([['他把书放在这儿。', explained({ words })]]),
  )
  expect([...findExpressions(sentences, ranges)]).toEqual([
    [9, [{ ...words[0]!, first: 9 }]],
    [10, [{ ...words[0]!, first: 9 }]],
  ])
})

test('each grammar point of a text is listed once, in the order of the text', () => {
  const pattern = (name: string, point?: string) => ({
    pattern: name,
    explanation: `${name} here`,
    ...(point && { point }),
  })
  const sentences = sentencesWith(
    text,
    new Map([
      [
        '李明还没还钱。',
        explained({ grammar: [pattern('b'), pattern('x', 'ba')] }),
      ],
      // the same point can be described in other words
      ['他把书放在这儿。', explained({ grammar: [pattern('y', 'ba')] })],
    ]),
  )
  expect(countPatterns(sentences)).toEqual([
    { ...pattern('b'), key: 'b', count: 1 },
    { ...pattern('x', 'ba'), key: 'ba', count: 2 },
  ])
})

test('a meaning is special if the dictionary lacks it and the word is not known', () => {
  const word = { level: null, isKnown: false, definitions: ['to open'] }
  expect(isSpecialHere({ word: '开', here: 'to drive' }, word)).toBe(true)
  expect(isSpecialHere({ word: '开', here: 'open' }, word)).toBe(false)
  expect(isSpecialHere({ word: '开' }, word)).toBe(false)
  expect(
    isSpecialHere({ word: '开', here: 'to drive' }, { ...word, isKnown: true }),
  ).toBe(false)
})

test('the reading of AI is used unless the user chose one', () => {
  const words = new Map(
    ['huan2', 'hai2'].map((pinyinText, id) => [
      id,
      { id, charText: '还', rank: 1, level: null, isKnown: false, pinyinText },
    ]),
  )
  const token = { text: '还', wordIds: [0, 1] }
  const read = (...rest: [Record<string, number>, string?]) =>
    wordOf(token, words, ...rest)?.pinyinText
  expect(read({})).toBe('huan2')
  expect(read({}, 'hai2')).toBe('hai2')
  expect(read({}, 'x1')).toBe('huan2')
  expect(read({ 还: 0 }, 'hai2')).toBe('huan2')
})

describe('grammar in a text', () => {
  const words = (sentence: string, pattern: string, at?: string[]) =>
    placesOf(sentence, { pattern, at }).map((place) => sentence.slice(...place))

  test('is found without the words of AI too', () => {
    expect(
      words('虽然下雨，可是他来了。', '虽然/尽管 + A, + 但是/可是/不过 + B'),
    ).toEqual(['虽然', '可是'])
    expect(words('他吃完了。', 'verb + 完/好/懂/错')).toEqual(['完'])
    expect(words('他来了。', 'topic + whole sentence')).toEqual([])
  })

  test('finds repeated words one after the other', () => {
    expect(placesOf('又大又好', { pattern: '', at: ['又', '又'] })).toEqual([
      [0, 1],
      [2, 3],
    ])
  })

  test('has no mark if it is known or turned off', () => {
    const states = { ba: 'learning', bei: 'known' } as const
    const all = { learning: true, new: true }
    expect(markOf('ba', states, all)).toBe('learning')
    expect(markOf('bei', states, all)).toBeUndefined()
    expect(markOf('bi', states, all)).toBe('new')
    expect(markOf(undefined, null, all)).toBe('new')
    expect(markOf('ba', states, { ...all, learning: false })).toBeUndefined()
    expect(markOf('bi', states, { ...all, new: false })).toBeUndefined()
  })
})

describe('help for words', () => {
  test('is merged, and dropped with its word', () => {
    const before = { words: [{ word: '书', here: 'a' }, { word: '钱' }] }
    const merged = mergeHelp(before, {
      words: [{ word: '书', here: 'b' }],
      names: [{ name: '李明', who: 'x' }],
    })
    expect(merged.words).toEqual([{ word: '书', here: 'b' }, { word: '钱' }])
    expect(fitHelp(merged, '我的书')).toEqual({
      words: [{ word: '书', here: 'b' }],
    })
  })

  test('decides the order in which to prepare them', () => {
    const word = (charText: string, level: number | null, rank = 1) => ({
      count: 1,
      word: { id: rank, charText, rank, level, isKnown: false },
    })
    const help = {
      words: [{ word: 'learned', isKey: true }],
    }
    const groups = wordsToPrepare(
      [
        word('better', 1),
        word('weak', 0),
        word('learned', 1),
        word('late', null, 9),
        word('early', null, 2),
        word('known', 9),
      ],
      help,
      ({ charText }) => help.words.find((entry) => entry.word === charText),
    )
    const names = (items: typeof groups.key) =>
      items.map((item) => item.word.charText)
    expect(names(groups.key)).toEqual(['learned'])
    expect(names(groups.other)).toEqual(['early', 'late'])
    expect(names(groups.weak)).toEqual(['weak', 'better'])
  })
})

test('a long text is asked for in blocks', () => {
  const sentences = Array.from({ length: 10 }, () => '好'.repeat(200))
  const blocks = toBlocks(sentences)
  expect(blocks.map((block) => block.length)).toEqual([3, 3, 3, 1])
  expect(keyWordsPerBlock(sentences, blocks.length)).toBe(3)
  expect(keyWordsPerBlock(['好。'], 1)).toBe(3)
  expect(toBlocks(['好'.repeat(900), '好'])).toHaveLength(2)
})
