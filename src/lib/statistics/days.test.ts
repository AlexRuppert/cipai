import { expect, test } from 'bun:test'
import {
  createCalendar,
  indexOfDay,
  isTimeZone,
  shiftDay,
  weekday,
} from './days'

const starts = (timeZone: string, first: string, last: string) =>
  createCalendar(timeZone)
    .days(first, last)
    .map(({ start }) => start.toISOString().slice(0, 16))

test('a day starts at midnight of the time zone, also when the clocks change', () => {
  expect(starts('Europe/Berlin', '2026-03-28', '2026-03-31')).toEqual([
    '2026-03-27T23:00',
    '2026-03-28T23:00', // this day has 23 hours
    '2026-03-29T22:00',
    '2026-03-30T22:00',
  ])
  expect(starts('Europe/Berlin', '2026-10-24', '2026-10-27')).toEqual([
    '2026-10-23T22:00',
    '2026-10-24T22:00', // this one 25
    '2026-10-25T23:00',
    '2026-10-26T23:00',
  ])
})

test('days work far from UTC and where the clocks change at midnight', () => {
  expect(starts('Pacific/Kiritimati', '2026-01-01', '2026-01-01')).toEqual([
    '2025-12-31T10:00',
  ])
  expect(starts('Pacific/Pago_Pago', '2026-01-01', '2026-01-01')).toEqual([
    '2026-01-01T11:00',
  ])
  expect(starts('Asia/Kathmandu', '2026-01-01', '2026-01-02')).toEqual([
    '2025-12-31T18:15',
    '2026-01-01T18:15',
  ])
  // 6 September 2026 has no midnight in Chile and starts at 1:00
  expect(starts('America/Santiago', '2026-09-05', '2026-09-07')).toEqual([
    '2026-09-05T04:00',
    '2026-09-06T04:00',
    '2026-09-07T03:00',
  ])
})

test('every moment belongs to the day whose start came last', () => {
  for (const timeZone of ['Europe/Berlin', 'America/Havana', 'Asia/Shanghai']) {
    const { days, dayOf } = createCalendar(timeZone)
    const year = days('2026-01-01', '2026-12-31')
    expect(year).toHaveLength(365)
    const times = year.map(({ start }) => start.getTime())
    for (const [i, { day, start }] of year.entries()) {
      for (const minutes of [0, 1, 600, 1379]) {
        const time = start.getTime() + minutes * 60_000
        expect(dayOf(new Date(time))).toBe(day)
        expect(indexOfDay(times, time)).toBe(i)
      }
    }
  }
})

test('calculate with days', () => {
  expect(shiftDay('2026-02-28', 1)).toBe('2026-03-01')
  expect(shiftDay('2026-01-01', -1)).toBe('2025-12-31')
  expect(['2026-12-21', '2026-12-27'].map(weekday)).toEqual([0, 6])
  expect(indexOfDay([5, 10], 4)).toBe(-1)
  expect(indexOfDay([5, 10], 99)).toBe(1)
})

test('know time zones', () => {
  expect(['Europe/Berlin', 'UTC', 'Mars/Base'].map(isTimeZone)).toEqual([
    true,
    true,
    false,
  ])
})
