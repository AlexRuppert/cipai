import { expect, test } from 'bun:test'
import { countHsk, countTags, parsePlan, planPath } from './session-plan'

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
  const cards = [3, 1, 999999, 3, 0].map((hsk) => ({ phrase: { hsk } }))
  expect(countHsk(cards)).toEqual([
    { level: 1, count: 1 },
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
