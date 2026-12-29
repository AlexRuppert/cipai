import { expect, test } from 'bun:test'
import { isSettled, promptFor, resultOf } from './attempts'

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

test('the prompt says whether the next recording counts', () => {
  const cases: [boolean[], boolean, string][] = [
    [[], false, 'Tap and say it'],
    [[], true, 'Tap to try again'],
    [[false], true, 'Try again, it still counts'],
    [[true], true, 'Try again for practice'],
    [[false, false], true, 'Try again for practice'],
  ]
  for (const [attempts, hasTake, prompt] of cases)
    expect(promptFor(attempts, hasTake)).toBe(prompt)
})
