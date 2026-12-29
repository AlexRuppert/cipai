import { expect, test } from 'bun:test'
import { extend, fit, padPoint, visible } from './strokes'

test('a finger is placed on the pad, also when it leaves it', () => {
  const pad = { left: 20, top: 100, width: 200, height: 200 }
  expect(padPoint({ x: 120, y: 150 }, pad)).toEqual({ x: 50, y: 25 })
  expect(padPoint({ x: 0, y: 900 }, pad)).toEqual({ x: 0, y: 100 })
})

test('a finger that hardly moved adds no point', () => {
  const stroke = [{ x: 10, y: 10 }]
  expect(extend(stroke, { x: 10.5, y: 10 })).toBe(stroke)
  expect(extend(stroke, { x: 12, y: 10 })).toHaveLength(2)
})

test('a small drawing in a corner fills the image and keeps its shape', () => {
  const small = [
    [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ],
    [
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ],
  ]
  const [flat, upright] = fit(small, 100)
  expect(flat).toEqual([
    { x: 8, y: 29 },
    { x: 92, y: 29 },
  ])
  expect(upright).toEqual([
    { x: 50, y: 29 },
    { x: 50, y: 71 },
  ])
})

test('a dot is visible and lies in the middle of the image', () => {
  expect(visible([{ x: 5, y: 5 }])).toHaveLength(2)
  expect(fit([[{ x: 5, y: 5 }]], 100)).toEqual([[{ x: 50, y: 50 }]])
})
