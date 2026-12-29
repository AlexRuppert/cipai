import { sortWords, toListWords } from '@/lib/transfer/word-list'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { expect, test } from 'bun:test'
import { isUnsaved, toListed, withEntriesByAi } from './suggested-words'

const words = [
  { charText: '鸳鸯锅', pinyinText: 'yuan1yang1guo1', meaning: 'split pot; x' },
  { charText: '涮', pinyinText: 'shuan4', meaning: 'to dip in broth' },
  { charText: '行', pinyinText: 'hang2', meaning: 'row' },
]
const entry = (id: number, charText: string, pinyinText: string) =>
  ({
    id,
    charText,
    pinyinText,
    level: charText === '涮' ? 3 : null,
    isKnown: false,
  }) as ReaderDto.Word
const dictionary = [
  entry(1, '涮', 'shuan4'),
  entry(2, '行', 'xing2'),
  entry(3, '行', 'hang2'),
]
const readingsOf = withEntriesByAi(words, (text) =>
  dictionary.filter(({ charText }) => charText === text),
)

test('a missing word is new like the others, and AI says which reading is meant', () => {
  const sorted = sortWords(words.map(toListed), readingsOf, {})
  expect(sorted).toMatchObject({ choices: [], unknown: [] })
  expect(sorted.present.map(({ id }) => id)).toEqual([1])
  const [missing, row] = sorted.newWords
  expect(missing).toMatchObject({
    key: '鸳鸯锅-yuan1yang1guo1',
    source: 'LLM',
    definitions: ['split pot', 'x'],
  })
  expect(isUnsaved(missing!)).toBe(true)
  expect(row!.id).toBe(3)
})

test('a list keeps all of them with their reading', () => {
  expect(toListWords(words.map(toListed), readingsOf, {})).toEqual(
    words.map(({ charText, pinyinText }) => ({ charText, pinyinText })),
  )
})
