import { expect, test } from 'bun:test'
import { findAgain, mainFirst, mainMeanings, splitMeanings } from './meanings'

const seven = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const pick = (definitions: string[], ...mainMeanings: string[]) => ({
  definitions,
  explanation: { usage: 'x', mainMeanings },
})

test('meanings picked by AI come first, in its order', () => {
  const entry = pick(seven, 'f', 'b')
  const rest = ['a', 'c', 'd', 'e', 'g']
  expect(splitMeanings(entry)).toEqual({ first: ['f', 'b'], rest })
  expect(mainFirst(entry)).toEqual(['f', 'b', ...rest])
  expect(mainMeanings(entry)).toEqual(['f', 'b'])
})

test('a picked meaning that was corrected since is ignored', () => {
  expect(splitMeanings(pick(['a', 'new'], 'old', 'a'))).toEqual({
    first: ['a'],
    rest: ['new'],
  })
  expect(splitMeanings(pick(['a'], 'old'))).toEqual({ first: ['a'], rest: [] })
})

test('without picks, a long entry shows five', () => {
  const split = (count: number) =>
    splitMeanings({ definitions: seven.slice(0, count) })
  expect(split(6)).toEqual({ first: seven.slice(0, 6), rest: [] })
  expect(split(7)).toEqual({ first: seven.slice(0, 5), rest: ['f', 'g'] })
  expect(mainFirst({ definitions: seven })).toEqual(seven)
  expect(mainMeanings({ definitions: seven })).toEqual(['a', 'b', 'c'])
  expect(splitMeanings({})).toEqual({ first: [], rest: [] })
})

test('picked meanings are found again in a new wording', () => {
  const definitions = [
    '(coll.) even if',
    'to estimate; to assess; to reckon',
    'a collection',
    'to leave',
  ]
  expect(findAgain(['to leave', 'even if'], definitions)).toEqual([
    'to leave',
    '(coll.) even if',
  ])
  // two that are one now, and one that is gone
  expect(
    findAgain(['to reckon', 'to estimate', 'blunt', 'collection'], definitions),
  ).toEqual(['to estimate; to assess; to reckon', 'a collection'])
})
