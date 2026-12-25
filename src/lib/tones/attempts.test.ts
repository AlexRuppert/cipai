import { expect, test } from 'bun:test'
import { isSettled, resultOf } from './attempts'

test('the best of the first two attempts counts', () => {
  const cases: [boolean[], boolean | null, boolean][] = [
    [[], null, false],
    [[true], true, true],
    [[false], false, false],
    [[false, true], true, true],
    [[false, false], false, true],
    [[false, false, true], false, true],
    [[true, false, false], true, true],
  ]
  for (const [attempts, result, settled] of cases) {
    expect(resultOf(attempts)).toBe(result)
    expect(isSettled(attempts)).toBe(settled)
  }
})
