import { expect, test } from 'bun:test'
import {
  countHsk,
  countLists,
  countTags,
  parsePlan,
  planPath,
} from './session-plan'

test('a plan survives the address', () => {
  const plan = {
    only: { tagIds: [1, 2], phraseQuery: 'a&b=c' },
    names: ['吃 & drink', '100%'],
  }
  expect(parsePlan(planPath(plan).split('?')[1])).toEqual(plan)
})

test('without a readable plan, all words are asked', () => {
  expect(planPath({})).toBe('/review')
  for (const query of [undefined, '', 'plan=', 'plan={', 'plan=null', 'plan=3'])
    expect(parsePlan(query)).toEqual({})
})

test('HSK levels are counted, without words that have none', () => {
  const cards = [3, 1, 999999, 3, 0].map((hsk) => ({
    phrase: { hsk, rank: 999999 },
  }))
  expect(countHsk(cards)).toEqual([
    { level: 1, count: 1 },
    { level: 3, count: 2 },
  ])
  const estimated = { phrase: { hsk: 999999, rank: 1000 } }
  expect(countHsk([...cards, estimated])).toHaveLength(2)
  expect(countHsk([...cards, estimated], true)).toEqual([
    { level: 1, count: 1 },
    { level: 2, count: 1 },
    { level: 3, count: 2 },
  ])
})

test('tags are counted, those of most cards first', () => {
  const [food, travel, home] = ['food', 'travel', 'home'].map((name, id) => ({
    id,
    name,
  }))
  const cards = [{ tags: [food, travel] }, { tags: [travel] }, { tags: [home] }]
  expect(
    countTags(cards).map(({ tag, count }) => `${tag.name} ${count}`),
  ).toEqual(['travel 2', 'food 1', 'home 1'])
})

test('a word counts once for its section and once for the list', () => {
  const list = (id: number, name: string, parentId: number | null) => ({
    id,
    name,
    parentId,
    position: id,
  })
  const food = list(1, 'Food', null)
  const book = list(2, 'Book', null)
  const [one, two] = [list(3, 'One', 2), list(4, 'Two', 2)]
  const cards = [{ lists: [one, two] }, { lists: [one, book] }, { lists: [] }]
  expect(
    countLists(cards, [one, food, two, book]).map(
      ({ list, count }) => `${list.name} ${count}`,
    ),
  ).toEqual(['Book 2', 'One 2', 'Two 1'])
})
