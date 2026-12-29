import { DEFAULT_TEXT_WISHES } from '@/lib/reader/text-wishes'
import { expect, test } from 'bun:test'
import { parseWrittenText, writtenTextRequest } from './parseWrittenText'

const material = {
  known: ['我', '喜欢'],
  knownWords: 200,
  knownCharacters: 3,
  learning: [{ word: '苹果', pinyin: 'ping2guo3', meaning: 'apple' }],
  hints: ['银行'],
}

test('sends only what the text needs', () => {
  expect(writtenTextRequest(DEFAULT_TEXT_WISHES, material, {
      topic: ' Food ',
      points: [
        {
          id: 'bi',
          title: 'More than',
          pattern: 'A + 比 + B + adjective',
          words: ['比'],
          level: 1,
        },
      ],
    })).toEqual({
    kind: 'story: a small point or surprise at the end',
    topic: 'Food',
    length: 150,
    level: 'beginner',
    known: '我 喜欢',
    grammar: ['A + 比 + B + adjective (More than)'],
    learning: material.learning,
    newWords: 2,
    hints: '银行',
  })
  expect(
    writtenTextRequest(
      DEFAULT_TEXT_WISHES,
      { ...material, knownWords: 2 },
      { topic: '', points: [] },
    ),
  ).toMatchObject({ knownIsAll: true })
  expect(
    writtenTextRequest(
      { ...DEFAULT_TEXT_WISHES, newWords: 'none' },
      { ...material, learning: [] },
      { topic: ' ', points: [] },
    ),
  ).toEqual({
    kind: 'story: a small point or surprise at the end',
    length: 150,
    level: 'beginner',
    known: '我 喜欢',
  })
})

test('leaves the choice of grammar to AI and follows the length', () => {
  const entry = { id: 'bi', title: 'More than', pattern: '比', words: [], level: 1 }
  const request = writtenTextRequest(
    { ...DEFAULT_TEXT_WISHES, length: 800, newWords: 'many', kind: 'diary' },
    material,
    { topic: '', points: [], options: [entry] },
  )
  expect(request).toMatchObject({
    kind: expect.stringMatching(/^diary: /),
    newWords: 20,
    grammarOptions: ['比 (More than)'],
  })
  expect(request).not.toHaveProperty('grammar')
})

const NO_HELP = { help: { words: [] }, explanations: [] }

test('keeps a text without a usable title', () => {
  const text = '小王：你好！\r\n小李：你好！\n'
  const content = '小王：你好！\n小李：你好！'
  expect(parseWrittenText({ title: ' 你好 ', text })).toEqual({
    title: '你好',
    content,
    ...NO_HELP,
  })
  for (const title of [undefined, 3, '好'.repeat(101)])
    expect(parseWrittenText({ title, text })).toEqual({
      title: '',
      content,
      ...NO_HELP,
    })
})

test('refuses what is not a Chinese text', () => {
  for (const answer of [
    null,
    [],
    {},
    { text: ' ' },
    { text: 'I cannot write about this. 对不起' },
    { text: '好'.repeat(5001) },
  ])
    expect(() => parseWrittenText(answer)).toThrow('unexpected format')
})
