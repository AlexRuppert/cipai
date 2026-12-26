import { expect, test } from 'bun:test'
import { TAGS_COLORS } from './colors'
import {
  chosenOf,
  choiceKey,
  countWords,
  nextColor,
  shortMeaning,
  summarize,
  tagAll,
  toAssignments,
  type Found,
  type KnownTag,
  type TaggableWord,
} from './tagging'

const word = (id: number, tagIds: number[] = []): TaggableWord => ({
  id,
  charText: `字${id}`,
  pinyinText: 'zi4',
  meaning: 'character',
  tagIds,
})
const words = (count: number) =>
  Array.from({ length: count }, (_, index) => word(index + 1))
const food: KnownTag = { id: 7, name: 'food', color: '#ffffff', emoji: null }
const found = (name: string, ...wordIds: number[]): Found => ({ name, wordIds })
const never = { isStopping: () => false, isGone: () => false }

test('later groups know the new tags of earlier ones', async () => {
  const asked: { size: number; names: string[]; maxNew: number }[] = []
  const answers: Found[] = []
  await tagAll(words(90), ['food'], [], true, {
    ...never,
    ask: async (group, names, maxNew) => {
      asked.push({ size: group.length, names, maxNew })
      return [found('Health', group[0]!.id), found('food', group[1]!.id)]
    },
    onAnswer: (_, more) => answers.push(...more),
  })
  expect(asked).toEqual([
    { size: 40, names: ['food'], maxNew: 3 },
    { size: 40, names: ['food', 'Health'], maxNew: 3 },
    { size: 10, names: ['food', 'Health'], maxNew: 3 },
  ])
  expect(answers).toHaveLength(6)
})

test('no more new tags are asked for once there are many, or if only some are wanted', async () => {
  const limits: number[] = []
  const steps = {
    ...never,
    ask: async (_: TaggableWord[], __: string[], maxNew: number) => {
      limits.push(maxNew)
      return []
    },
    onAnswer: () => {},
  }
  const invented = (count: number) =>
    Array.from({ length: count }, (_, index) => found(`new ${index}`, 1))
  await tagAll(words(1), ['food'], invented(8), true, steps)
  await tagAll(words(1), ['food'], invented(12), true, steps)
  await tagAll(words(1), ['food'], [], false, steps)
  expect(limits).toEqual([2, 0, 0])
})

test('a failure keeps the answers before it, and stopping asks no further', async () => {
  const done: number[] = []
  let requests = 0
  const failing = tagAll(words(80), [], [], true, {
    ...never,
    ask: async () => {
      if (++requests === 2) throw new Error('offline')
      return []
    },
    onAnswer: (group) => done.push(group.length),
  })
  await expect(failing).rejects.toThrow('offline')
  expect(done).toEqual([40])

  requests = 0
  await tagAll(words(80), [], [], true, {
    ask: async () => (requests++, []),
    onAnswer: () => {},
    isStopping: () => requests === 1,
    isGone: () => false,
  })
  expect(requests).toBe(1)
})

test('an answer for someone who signed out is dropped', async () => {
  let isGone = false
  let answers = 0
  await tagAll(words(1), [], [], true, {
    ask: async () => ((isGone = true), []),
    onAnswer: () => answers++,
    isStopping: () => false,
    isGone: () => isGone,
  })
  expect(answers).toBe(0)
})

test('a summary merges the groups and leaves out what words have already', () => {
  const all = [word(1, [7]), word(2), word(3), word(4)]
  const [health, foods, ...rest] = summarize(
    [
      found('food', 1, 2),
      { ...found('health', 2, 3), emoji: '🏥' },
      found('Health', 3, 4, 99),
    ],
    all,
    [food],
  )
  expect(rest).toEqual([])
  expect(health).toMatchObject({ name: 'health', emoji: '🏥', isNew: true })
  expect(health!.words.map(({ id }) => id)).toEqual([2, 3, 4])
  expect(foods).toMatchObject({ id: 7, isNew: false })
  expect(foods!.words.map(({ id }) => id)).toEqual([2])
})

test('new tags need three words, and only the five largest stay', () => {
  const answers = [
    found('tiny', 1, 2),
    ...['a', 'b', 'c', 'd', 'e'].map((name) => found(name, 1, 2, 3, 4)),
    found('small', 1, 2, 3),
  ]
  const typed: KnownTag = { name: 'typed', color: '#000000', emoji: null }
  const proposals = summarize([...answers, found('typed', 1)], words(4), [
    typed,
  ])
  expect(proposals.map(({ name }) => name)).toEqual([
    'a',
    'b',
    'c',
    'd',
    'e',
    'typed', // wanted by the user, so without limits
  ])
  expect(new Set(proposals.map(({ color }) => color)).size).toBe(6)
})

test('tags and single words can be turned off', () => {
  const proposals = summarize(
    [found('food', 1, 2), found('health', 2, 3, 4)],
    words(4),
    [food],
  )
  expect(countWords(proposals)).toBe(4)
  const off = new Set([
    choiceKey({ name: 'health' }),
    choiceKey({ name: 'food' }, { id: 1 }),
  ])
  const chosen = chosenOf(proposals, off)
  expect(chosen.map(({ name }) => name)).toEqual(['food'])
  expect(countWords(chosen)).toBe(1)
})

test('saving uses the tags as they are now', () => {
  const proposals = summarize(
    [found('food', 1), found('gone', 1), found('health', 1, 2, 3)],
    words(3),
    [food, { ...food, id: 8, name: 'gone' }],
  )
  const renamed = { id: 7, name: 'meals', color: '#123456', emoji: '🍜' }
  expect(toAssignments(proposals, [renamed])).toEqual([
    {
      name: 'health',
      color: TAGS_COLORS[0]!,
      emoji: null,
      flashcardIds: [1, 2, 3],
    },
    { name: 'meals', color: '#123456', emoji: '🍜', flashcardIds: [1] },
  ])
})

test('a new tag gets the least used color', () => {
  expect(nextColor([])).toBe(TAGS_COLORS[0]!)
  expect(nextColor(TAGS_COLORS.slice(0, 2).map((color) => ({ color })))).toBe(
    TAGS_COLORS[2]!,
  )
})

test('meanings are shortened', () => {
  expect(shortMeaning(['a', 'b', 'c', 'd'])).toBe('a; b; c')
  expect(shortMeaning(['x'.repeat(200)])).toHaveLength(80)
})
