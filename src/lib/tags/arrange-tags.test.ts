import { expect, test } from 'bun:test'
import { arrangeTags, findTags, mergeTags } from './arrange-tags'

const tags = ['HSK 10', 'food', 'HSK 2'].map((name, id) => ({ id, name }))
const names = (list: { name: string }[]) => list.map(({ name }) => name)

test('tags are alphabetical, with numbers by their value', () => {
  expect(names(arrangeTags(tags))).toEqual(['food', 'HSK 2', 'HSK 10'])
})

test('tags are found by a part of the name, in any case', () => {
  expect(names(findTags(tags, 'hsk'))).toEqual(['HSK 10', 'HSK 2'])
  expect(names(findTags(tags, 'OO'))).toEqual(['food'])
  expect(findTags(tags, '')).toEqual(tags)
})

test('a tag created on a card is added once', () => {
  const created = { id: 9, name: 'new' }
  expect(mergeTags(tags, [tags[0]!, created])).toEqual([...tags, created])
  expect(mergeTags(tags, [tags[0]!])).toBe(tags)
})
