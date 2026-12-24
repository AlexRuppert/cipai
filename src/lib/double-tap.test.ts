import { expect, test } from 'bun:test'
import { createDoubleTapGuard } from './double-tap'

test('ignores the second tap of a double tap, also on a button that just appeared', () => {
  let time = 1000
  const isSecondTap = createDoubleTapGuard(() => time)
  const tapAfter = (ms: number) => {
    time += ms
    return isSecondTap()
  }
  expect(tapAfter(200)).toBe(true)
  expect(tapAfter(200)).toBe(false)
  expect(tapAfter(250)).toBe(true)
  // counted from the tap that worked, so that impatient tapping is not ignored for long
  expect(tapAfter(100)).toBe(false)
})
