import { expect, it } from 'bun:test'
import {
  markHard,
  NO_WALK,
  parseHardWords,
  parseWalk,
  unmarkHard,
  withPlace,
} from './saved'

const word = {
  charText: '行',
  pinyinText: 'hang2',
}

it('remembers where the user was in a text until its end', () => {
  const walk = withPlace({ ...NO_WALK, textId: 5 }, 5, 120)

  expect(parseWalk(JSON.stringify(walk))).toEqual(walk)
  expect(walk.places).toEqual({ 5: 120 })
  expect(withPlace(walk, 5, null).places).toEqual({})
})

it('does not collect places without limit', () => {
  let walk = NO_WALK
  for (let id = 1; id <= 50; id++) walk = withPlace(walk, id, id)
  expect(Object.keys(walk.places)).toHaveLength(30)
  expect(walk.places[50]).toBe(50)
})

it('reads whatever was stored', () => {
  expect(parseWalk(null)).toEqual(NO_WALK)
  expect(parseWalk('{')).toEqual(NO_WALK)
  expect(
    parseWalk(
      '{"size":25,"kind":"?","last":["1",2],"textId":"3","places":{"4":"5","6":7}}',
    ),
  ).toEqual({ ...NO_WALK, last: [2], places: { 6: 7 } })
  expect(parseHardWords('{"soon":["行|hang2","行",3]}').soon).toEqual([
    '行|hang2',
  ])
})

it('marks a word once, until the user removes it', () => {
  const marked = markHard(parseHardWords(null), word)

  expect(marked.soon).toEqual(['行|hang2'])
  expect(markHard(marked, word)).toBe(marked)
  expect(parseHardWords(JSON.stringify(marked))).toEqual(marked)
  expect(unmarkHard(marked, '行|hang2').soon).toEqual([])
})
