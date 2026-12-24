import { expect, test } from 'bun:test'
import { nextStroke, tracingDone, wrongStroke } from './stroke-texts'

test('tracing says what comes next and what was wrong', () => {
  expect(nextStroke(0, 8)).toBe('Draw stroke 1 of 8')
  expect(wrongStroke(false, false)).toBe('Not quite, try again')
  expect(wrongStroke(true, false)).toBe('Right line, other direction')
  expect(wrongStroke(true, true)).toBe('It goes like this')
})

test('the end does not count mistakes', () => {
  expect(tracingDone(0, 8)).toBe('All 8 strokes right')
  expect(tracingDone(4, 8)).toBe('Done, all 8 strokes')
})
