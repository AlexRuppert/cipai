import { expect, test } from 'bun:test'
import { isOutdated } from './outdated'

test.each([
  ['12:29', false],
  ['12:31', true],
])('after 30 minutes, at %s: %p', (time, expected) => {
  const at = (clock: string) => new Date(`2026-12-24T${clock}:00`)
  expect(isOutdated(at('12:00'), at(time))).toBe(expected)
})

test('after midnight at once', () => {
  const late = new Date('2026-12-24T23:59:00')
  expect(isOutdated(late, new Date('2026-12-25T00:01:00'))).toBe(true)
})
