import { expect, test } from 'bun:test'
import { countReadings, groupByPlace } from './bands'

test('characters are grouped by how common they are, without empty bands', () => {
  const at = (place: number | null, isKnown = true) => ({ place, isKnown })
  const bands = groupByPlace([
    at(1),
    at(100, false),
    at(101),
    at(3001),
    at(null),
  ])
  expect(bands).toEqual([
    {
      from: 1,
      to: 100,
      size: 100,
      known: 1,
      learning: 1,
      characters: [at(1), at(100, false)],
    },
    {
      from: 101,
      to: 250,
      size: 150,
      known: 1,
      learning: 0,
      characters: [at(101)],
    },
    {
      from: 3001,
      to: null,
      size: 2,
      known: 2,
      learning: 0,
      characters: [at(3001), at(null)],
    },
  ])
})

test('readings in the own words and in other common words are counted', () => {
  expect(
    countReadings({
      readings: [{ isKnown: true }, { isKnown: false }],
      others: ['a1'],
    }),
  ).toEqual({ known: 1, total: 3 })
})
