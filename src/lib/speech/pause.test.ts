import { expect, test } from 'bun:test'
import { createPauseDetector } from './pause'

/** When recording ends, for a loudness every 50 ms. */
function endOf(levels: number[]) {
  const hasStopped = createPauseDetector()
  const index = levels.findIndex((level, i) => hasStopped(level, i * 50))
  return index === -1 ? null : index * 50
}
const many = (count: number, level: number) => Array(count).fill(level)

test('waits for a voice, and for the second syllable', () => {
  expect(endOf(many(60, 0.002))).toBeNull()
  expect(
    endOf([...many(20, 0), ...many(6, 0.3), ...many(5, 0), ...many(6, 0.2)]),
  ).toBeNull()
})

test('ends after the word, also in a noisy room', () => {
  expect(endOf([...many(10, 0.02), ...many(8, 0.4), ...many(40, 0.02)])).toBe(
    850 + 700,
  )
})
