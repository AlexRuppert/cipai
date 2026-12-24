import { expect, test } from 'bun:test'
import { moonLight, moonPhase, moonPath } from './moon'

/** The formula uses the average month, so it can be wrong by more than half a day. */
const TOLERANCE = 0.03

test('knows the phase at real new and full moons', () => {
  const distance = (time: string, phase: number) => {
    const difference = Math.abs(moonPhase(new Date(time)) - phase)
    return Math.min(difference, 1 - difference)
  }
  // solar eclipses happen at new moon, lunar eclipses at full moon
  expect(distance('1999-08-11T11:03Z', 0)).toBeLessThan(TOLERANCE)
  expect(distance('2024-04-08T18:18Z', 0)).toBeLessThan(TOLERANCE)
  expect(distance('2026-08-12T17:46Z', 0)).toBeLessThan(TOLERANCE)
  expect(distance('2018-07-27T20:22Z', 0.5)).toBeLessThan(TOLERANCE)
  expect(distance('2025-09-07T18:12Z', 0.5)).toBeLessThan(TOLERANCE)
})

test('the light grows until full moon and shrinks again', () => {
  expect(moonLight(0)).toBeCloseTo(0)
  expect(moonLight(0.25)).toBeCloseTo(0.5)
  expect(moonLight(0.5)).toBeCloseTo(1)
  expect(moonLight(0.75)).toBeCloseTo(0.5)
})

test('the lit side is right while the moon grows, and left afterwards', () => {
  const path = (phase: number) => moonPath(phase, 10)
  expect(path(0.125)).toBe('M0 -10A10 10 0 0 1 0 10A7.07 10 0 0 0 0 -10Z')
  expect(path(0.375)).toBe('M0 -10A10 10 0 0 1 0 10A7.07 10 0 0 1 0 -10Z')
  expect(path(0.625)).toBe('M0 -10A10 10 0 0 0 0 10A7.07 10 0 0 0 0 -10Z')
  expect(path(0.875)).toBe('M0 -10A10 10 0 0 0 0 10A7.07 10 0 0 1 0 -10Z')
})
