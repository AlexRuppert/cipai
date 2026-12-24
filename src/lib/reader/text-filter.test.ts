import { expect, test } from 'bun:test'
import {
  changeTextFilter,
  describeTextFilter,
  matchesTextFilter,
  startOfPeriod,
  toggleIn,
  type TextFilter,
} from './text-filter'

const text = {
  level: 3 as number | null,
  amounts: { known: 80, learning: 10, new: 10 },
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

test('conditions that are off leave no trace', () => {
  expect(toggleIn(toggleIn({}, 'levels', 2), 'levels', 2)).toEqual({})
  expect(changeTextFilter({ from: '2026-12-20' }, { from: '' })).toEqual({})
  expect(startOfPeriod(7, new Date(2026, 11, 24))).toBe('2026-12-18')
})

test('each condition can be taken off by itself', () => {
  const filter = { levels: [2, 7], shares: [3], from: '2026-12-01' }
  const conditions = describeTextFilter(filter)
  expect(conditions.map(({ label }) => label)).toEqual([
    '≈ HSK 2',
    '≈ HSK 7+',
    '95% or more known',
    'Since 1 Dec 2026',
  ])
  expect(conditions[0]!.without).toEqual({ ...filter, levels: [7] })
  expect(conditions[3]!.without).toEqual({ levels: [2, 7], shares: [3] })
})
