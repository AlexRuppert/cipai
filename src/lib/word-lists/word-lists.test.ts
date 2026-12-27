import { expect, test } from 'bun:test'
import {
  arrangeLists,
  createWordIndex,
  isSameWord,
  namesOf,
  nextSection,
} from './word-lists'

const hang = { charText: '行', pinyinText: 'hang2' }
const xing = { charText: '行', pinyinText: 'xing2' }
const open = { charText: '行', pinyinText: '' }

test('a word of a list means its reading, or any while that is open', () => {
  expect(isSameWord(hang, hang)).toBe(true)
  expect(isSameWord(hang, xing)).toBe(false)
  expect(isSameWord(open, xing)).toBe(true)
  // only the list may leave the reading open
  expect(isSameWord(hang, open)).toBe(false)
  expect(createWordIndex([hang, open])(xing)).toEqual([open])
  expect(createWordIndex([hang])({ charText: '走', pinyinText: '' })).toEqual(
    [],
  )
})

test('sections follow their list and have its name', () => {
  const lists = [
    { id: 1, name: 'Lesson 2', parentId: 3, position: 1 },
    { id: 2, name: 'Food', parentId: null, position: 1 },
    { id: 3, name: 'Book', parentId: null, position: 0 },
    { id: 4, name: 'Lesson 1', parentId: 3, position: 0 },
  ]
  expect(arrangeLists(lists).map(({ id }) => id)).toEqual([3, 4, 1, 2])
  expect(namesOf(lists).get(1)).toBe('Book · Lesson 2')
  expect(namesOf(lists).get(2)).toBe('Food')
})

test('goes on with the first section that has words to add', () => {
  const done = { words: 2, inLibrary: 2 }
  const begun = { words: 2, inLibrary: 1 }
  expect(nextSection([done, begun, { words: 2, inLibrary: 0 }])).toBe(begun)
  expect(nextSection([done])).toBe(done)
  expect(nextSection([])).toBeUndefined()
})
