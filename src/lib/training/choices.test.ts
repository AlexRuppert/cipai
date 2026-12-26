import { expect, test } from 'bun:test'
import { mergeTraining, NO_CHOICES, type WithAnswers } from './choices'

const saved: WithAnswers = {
  group: 'missed',
  answers: { 一: [true], 二: [false], 三: [true] },
  soon: ['四', '五'],
  leftOut: ['六'],
}

test('an empty device gets the training of a backup', () => {
  const { answers, soon, leftOut } = saved
  expect(mergeTraining({ ...NO_CHOICES, answers: {} }, saved)).toEqual({
    group: 'all',
    answers,
    soon,
    leftOut,
  })
})

test('what the device knows about an item stays, and twice changes nothing', () => {
  const own: WithAnswers = {
    group: 'new',
    answers: { 一: [false], 六: [true] },
    soon: ['二'],
    leftOut: ['四'],
  }
  const merged = mergeTraining(own, saved)
  expect(merged).toEqual({
    group: 'new',
    answers: { 一: [false], 六: [true], 三: [true] },
    soon: ['二', '五'],
    leftOut: ['四'],
  })
  expect(mergeTraining(merged, saved)).toEqual(merged)
})
