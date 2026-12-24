import type { DictionaryEntry } from 'chinese-lexicon'
import { expect, test } from 'bun:test'
import { rankByFrequency } from './seed-transform'

const entry = (
  simp: string,
  share: number | undefined,
  boost = 1,
  pinyinFrequency?: number,
) =>
  ({
    simp,
    boost,
    statistics: {
      movieWordCountPercent: share,
      bookWordCountPercent: share,
      pinyinFrequency,
    },
  }) as DictionaryEntry

test('words are ranked by frequency, which is shared among their readings', () => {
  const entries = {
    unknown: entry('囍', undefined),
    rare: entry('妾', 0.001),
    capital: entry('都', 0.4, 2, 93),
    all: entry('都', 0.4, 1, 5680),
    surname: entry('都', 0.4, 3),
    eastAndWest: entry('东西', 0.2, 33),
    thing: entry('东西', 0.2, 36),
  }
  const ranks = rankByFrequency(Object.values(entries))
  const order = [...ranks.keys()].map((found) =>
    Object.keys(entries).find(
      (name) => entries[name as keyof typeof entries] === found,
    ),
  )
  expect(order).toEqual([
    'all',
    'thing',
    'eastAndWest',
    'capital',
    'rare',
    'surname',
  ])
  expect([...ranks.values()]).toEqual([1, 2, 3, 4, 5, 6])
})
