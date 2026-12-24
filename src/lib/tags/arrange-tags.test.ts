import { expect, test } from 'bun:test'
import { arrangeTags, mergeTags } from './arrange-tags'

const tags = ['HSK 10', 'food', 'HSK 2'].map((name, id) => ({ id, name }))
const names = (list: { name: string }[]) => list.map(({ name }) => name)

test('tags are alphabetical, chosen ones first', () => {
  expect(names(arrangeTags(tags, []))).toEqual(['food', 'HSK 2', 'HSK 10'])
  expect(names(arrangeTags(tags, [0]))).toEqual(['HSK 10', 'food', 'HSK 2'])
})

test('a tag created on a card is added once', () => {
  const created = { id: 9, name: 'new' }
  expect(mergeTags(tags, [tags[0]!, created])).toEqual([...tags, created])
  expect(mergeTags(tags, [tags[0]!])).toBe(tags)
})
