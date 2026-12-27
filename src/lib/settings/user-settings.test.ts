import { expect, test } from 'bun:test'
import { offeredMinutes } from './user-settings'

test('a session length that is no longer offered becomes the longest one', () => {
  expect([3, 5, 8, 10, 15, 30].map(offeredMinutes)).toEqual([
    3, 5, 8, 10, 15, 15,
  ])
})
