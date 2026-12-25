import { expect, test } from 'bun:test'
import {
  changeTextFilter,
  describeTextFilter,
  matchesTextFilter,
  sortTexts,
  startOfPeriod,
  toggleIn,
  type TextFilter,
} from './text-filter'

const text = {
  level: 3 as number | null,
  amounts: { known: 80, learning: 10, new: 10 },
  origin: 'user' as 'user' | 'ai',
  isFinished: false,
  createdAt: new Date(2026, 11, 20, 23, 30) as Date | null,
  updatedAt: new Date(2026, 11, 24),
}
const fits = (filter: TextFilter, changes: Partial<typeof text> = {}) =>
  matchesTextFilter({ ...text, ...changes }, filter)

test('texts are filtered by level, known share and day', () => {
  expect(fits({})).toBe(true)
  expect(fits({ levels: [1, 3] })).toBe(true)
  expect(fits({ levels: [1] })).toBe(false)
  expect(fits({ levels: [1] }, { level: null })).toBe(false)
  expect(fits({ shares: [2] })).toBe(true)
  expect(fits({ shares: [0, 1, 3] })).toBe(false)
  // without words there is no share
  const none = { amounts: { known: 0, learning: 0, new: 0 } }
  expect(fits({ shares: [0] }, none)).toBe(false)
  // both days are included, also late in the evening
  expect(fits({ from: '2026-12-20', to: '2026-12-20' })).toBe(true)
  expect(fits({ from: '2026-12-21' })).toBe(false)
  expect(fits({ to: '2026-12-19' })).toBe(false)
  expect(fits({ from: '2026-12-21' }, { createdAt: null })).toBe(true)
  expect(fits({ levels: [3], shares: [0] })).toBe(false)
})

test('texts are filtered by who wrote them and by progress', () => {
  expect(fits({ origin: 'user', progress: 'unfinished' })).toBe(true)
  expect(fits({ origin: 'ai' })).toBe(false)
  expect(fits({ origin: 'ai' }, { origin: 'ai' })).toBe(true)
  expect(fits({ progress: 'finished' })).toBe(false)
  expect(fits({ progress: 'finished' }, { isFinished: true })).toBe(true)
})

test('texts are sorted, equal ones with the newest first', () => {
  const make = (id: number, level: number | null, known: number) => ({
    id,
    level,
    amounts: { known, learning: 0, new: 10 },
  })
  const texts = [
    make(1, null, 5),
    make(2, 3, 5),
    make(3, 1, 90),
    make(4, null, 0),
  ]
  const order = (sort: Parameters<typeof sortTexts>[1]) =>
    sortTexts(texts, sort).map(({ id }) => id)
  expect(order('date')).toEqual([1, 2, 3, 4])
  expect(order('known')).toEqual([3, 1, 2, 4])
  expect(order('level')).toEqual([3, 2, 1, 4])
})

test('conditions that are off leave no trace', () => {
  expect(toggleIn(toggleIn({}, 'levels', 2), 'levels', 2)).toEqual({})
  expect(changeTextFilter({ from: '2026-12-20' }, { from: '' })).toEqual({})
  expect(startOfPeriod(7, new Date(2026, 11, 24))).toBe('2026-12-18')
})

test('each condition can be taken off by itself', () => {
  const filter: TextFilter = {
    levels: [2, 7],
    shares: [3],
    from: '2026-12-01',
  }
  const conditions = describeTextFilter(filter)
  expect(conditions.map(({ label }) => label)).toEqual([
    '≈ HSK 2',
    '≈ HSK 7+',
    '95% or more known',
    'Since 1 Dec 2026',
  ])
  const both = describeTextFilter({ origin: 'ai', progress: 'finished' })
  expect(both).toEqual([
    { label: 'Written by AI', without: { progress: 'finished' } },
    { label: 'Finished', without: { origin: 'ai' } },
  ])
  expect(conditions[0]!.without).toEqual({ ...filter, levels: [7] })
  expect(conditions[3]!.without).toEqual({ levels: [2, 7], shares: [3] })
})
