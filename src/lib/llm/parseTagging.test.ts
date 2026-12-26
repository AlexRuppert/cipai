import { expect, test } from 'bun:test'
import { parseTagging, taggingRequest } from './parseTagging'

const words = ['饺子', '感冒', '发烧'].map((charText, index) => ({
  id: 100 + index,
  charText,
  pinyinText: 'x1',
  meaning: 'meaning',
}))
const wishes = { words, tagNames: ['food', 'Slang'], maxNew: 1, avoid: [] }

test('the request numbers the words and has only what is needed', () => {
  expect(taggingRequest({ ...wishes, words: words.slice(0, 1) })).toEqual({
    tags: ['food', 'Slang'],
    vocabulary: [{ n: 1, word: '饺子', pinyin: 'x1', meaning: 'meaning' }],
    maxNew: 1,
  })
  expect(taggingRequest({ ...wishes, avoid: ['health'] }).avoid).toEqual([
    'health',
  ])
})

test('tags get the ids of their words', () => {
  // as DeepSeek answered
  const answer = {
    tags: [
      { name: 'food', words: [1] },
      { name: 'health', emoji: '🏥', words: [2, 3] },
    ],
  }
  expect(parseTagging(answer, wishes)).toEqual([
    { name: 'food', wordIds: [100] },
    { name: 'health', emoji: '🏥', wordIds: [101, 102] },
  ])
  expect(parseTagging({ tags: [] }, wishes)).toEqual([])
})

test('existing tags are recognized in any spelling and keep their look', () => {
  const answer = { tags: [{ name: ' slang ', emoji: '😎', words: [2, 2] }] }
  expect(parseTagging(answer, wishes)).toEqual([
    { name: 'Slang', wordIds: [101] },
  ])
})

test('unwanted new tags are dropped', () => {
  const answer = {
    tags: [
      { name: 'Health', words: [2] },
      { name: 'x'.repeat(31), words: [2] },
      { name: '!!', words: [2] },
      { name: 'body', emoji: 'body', words: [2] },
      { name: 'illness', words: [2] },
    ],
  }
  expect(parseTagging(answer, { ...wishes, avoid: ['health'] })).toEqual([
    { name: 'body', wordIds: [101] },
  ])
  expect(parseTagging(answer, { ...wishes, maxNew: 0 })).toEqual([])
})

test('unusable parts are dropped', () => {
  const answer = {
    tags: [
      null,
      { name: 'food' },
      { name: 'food', words: [0, 4, 'one', null] },
      { words: [1] },
      { name: 'food', words: ['1', 9] },
    ],
  }
  expect(parseTagging(answer, wishes)).toEqual([
    { name: 'food', wordIds: [100] },
  ])
})

test.each([[[]], [null], [{ tags: 'food' }]])('%p is not an answer', (answer) => {
  expect(() => parseTagging(answer, wishes)).toThrow('unexpected format')
})
