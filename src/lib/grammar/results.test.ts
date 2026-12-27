import { expect, test } from 'bun:test'
import {
  addResult,
  mergeResults,
  parseResults,
  replaceResult,
  resultInRound,
  seemsKnown,
  sortForPractice,
  type GrammarResults,
} from './results'

const add = (results: GrammarResults, day: number, isRight: boolean) =>
  addResult(results, 'ba', { day: `2026-12-0${day}`, isRight })

test('a point seems known after good rounds on two days in a row', () => {
  let results = add({}, 1, true)
  results = add(results, 1, true)
  expect(seemsKnown(results, 'ba')).toBe(false)
  results = add(results, 2, true)
  expect(seemsKnown(results, 'ba')).toBe(true)
  expect(seemsKnown(results, 'bei')).toBe(false)
  results = add(results, 3, false)
  expect(seemsKnown(results, 'ba')).toBe(false)
  results = add(results, 4, true)
  expect(seemsKnown(results, 'ba')).toBe(false)
})

test('the last round of a day counts', () => {
  const results = add(add(add({}, 1, true), 2, false), 2, true)
  expect(seemsKnown(results, 'ba')).toBe(true)
  expect(seemsKnown(add(results, 2, false), 'ba')).toBe(false)
})

test('a question that is taken out no longer counts', () => {
  const [first, second, other] = [{ id: 'ba' }, { id: 'ba' }, { id: 'bei' }]
  const round = [first!, second!, other!]
  const answers = new Map([[first!, false]])
  expect(resultInRound('ba', round, answers)).toBe(null)
  answers.set(second!, true)
  expect(resultInRound('ba', round, answers)).toBe(false)
  expect(resultInRound('ba', [second!, other!], answers)).toBe(true)
  expect(resultInRound('ba', [other!], answers)).toBe(null)

  const before = add({}, 1, true)
  const after = add(before, 2, false)
  const replace = (isRight: boolean | null, days = before.ba) =>
    replaceResult(after, 'ba', days, { day: '2026-12-02', isRight })
  expect(replace(true)).toEqual(add(before, 2, true))
  expect(replace(null)).toEqual(before)
  expect(replace(null, [])).toEqual({})
})

test('missed points come first, then new ones, then those from the longest ago', () => {
  const on = (day: string, isRight: boolean) => [{ day, isRight }]
  const results = {
    late: on('2026-12-03', true),
    early: on('2026-12-01', true),
    missed: on('2026-12-03', false),
  }
  expect(sortForPractice(['late', 'early', 'new', 'missed'], results)).toEqual([
    'missed',
    'new',
    'early',
    'late',
  ])
})

test('stored nonsense is left out, and the device counts more than a backup', () => {
  const day = { day: '2026-12-01', isRight: true }
  expect(parseResults(null)).toEqual({})
  expect(parseResults('x')).toEqual({})
  expect(
    parseResults({ ba: [day, { day: 5 }, null], bei: 'x', guo: [{}] }),
  ).toEqual({ ba: [day] })
  const own = { ba: [{ ...day, isRight: false }] }
  expect(mergeResults(own, { ba: [day], guo: [day] })).toEqual({
    ...own,
    guo: [day],
  })
})
