import { expect, test } from 'bun:test'
import {
  addChoice,
  confusedTexts,
  KEPT_ANSWERS,
  openMixUps,
  pairKey,
  parseMixUps,
  stateOf,
  type MixUps,
} from './mix-ups'

const KEY = pairKey('买', '卖')
/** Each answer is a day and whether 买 or 卖 was chosen when 买 was asked. */
const answer = (mixUps: MixUps, ...answers: [day: number, chosen: string][]) =>
  answers.reduce(
    (before, [day, chosen]) =>
      addChoice(before, {
        asked: '买',
        chosen,
        offered: ['卖', '头'],
        day: `2026-12-${10 + day}`,
      }),
    mixUps,
  )
const state = (mixUps: MixUps) => stateOf(mixUps[KEY])

test('a pair is a mix-up once it was confused twice, in either direction', () => {
  const once = answer({}, [1, '卖'])
  expect(state(once)).toBe('once')
  expect(openMixUps(once)).toEqual([])
  const twice = addChoice(once, {
    asked: '卖',
    chosen: '买',
    offered: ['买'],
    day: '2026-12-11',
  })
  expect(state(twice)).toBe('mix-up')
  expect(openMixUps(twice)).toEqual([KEY])
  expect(Object.keys(twice)).toEqual([KEY])
})

test('a single mistake was a guess if the two are told apart next time', () => {
  const guessed = answer({}, [1, '卖'], [1, '买'])
  expect(state(guessed)).toBeNull()
  // but it still counts if they are confused again
  expect(state(answer(guessed, [5, '卖']))).toBe('mix-up')
})

test('a mix-up is solved on two different days, and returns with another mistake', () => {
  const mixUp = answer({}, [1, '卖'], [1, '卖'], [2, '买'], [2, '买'])
  expect(state(mixUp)).toBe('mix-up')
  expect(state(answer(mixUp, [3, '卖'], [4, '买']))).toBe('mix-up')
  const solved = answer(mixUp, [3, '买'])
  expect(state(solved)).toBeNull()
  expect(state(answer(solved, [9, '卖']))).toBe('mix-up')
})

test('right answers are kept only for open pairs that were offered', () => {
  expect(answer({}, [1, '买'])).toEqual({})
  const mixUp = answer({}, [1, '卖'], [1, '卖'])
  const other = {
    asked: '买',
    chosen: '买',
    offered: ['头'],
    day: '2026-12-12',
  }
  expect(addChoice(mixUp, other)).toBe(mixUp)
  const solved = answer(mixUp, [2, '买'], [3, '买'])
  expect(answer(solved, [4, '买'])).toBe(solved)
})

test('with many answers, the state stays right', () => {
  let mixUps: MixUps = {}
  for (let day = 0; day < 15; day++)
    mixUps = answer(mixUps, [day, day % 2 ? '买' : '卖'])
  expect(mixUps[KEY]).toHaveLength(KEPT_ANSWERS)
  expect(state(mixUps)).toBe('mix-up')
})

test('what was confused twice is offered before what was confused once', () => {
  let mixUps = answer({}, [1, '头'], [1, '卖'], [2, '卖'])
  mixUps = addChoice(mixUps, {
    asked: '2-4',
    chosen: '2-3',
    offered: [],
    day: '2026-12-12',
  })
  const confused = confusedTexts(mixUps)
  expect(confused('买')).toEqual(['卖', '头'])
  expect(confused('头')).toEqual(['买'])
  expect(confused('水')).toEqual([])
  expect(openMixUps(mixUps)).toEqual([KEY])
})

test('texts that cannot be a pair are ignored, also in the storage', () => {
  const day = '2026-12-12'
  const long = { asked: '买', chosen: '一'.repeat(13), offered: [], day }
  expect(addChoice({}, long)).toEqual({})
  const good = { day, asked: '买', isRight: false }
  expect(
    parseMixUps({ [KEY]: [good, { day }], 买: [good], '买|头': 'x' }),
  ).toEqual({ [KEY]: [good] })
  expect(parseMixUps('x')).toEqual({})
})
