import type { TrainingItem } from '@/lib/training/items'
import { rawDb } from '@/server/db/connection'
import { createUser, type TestUser } from '@/test/api'
import { expect, test } from 'bun:test'

const NO = { isSoon: false, isLeftOut: false }
const hear: TrainingItem = {
  training: 'hear',
  item: '2-4',
  answers: [true, false],
  ...NO,
}
const grammar: TrainingItem = {
  training: 'grammar',
  item: 'ba',
  answers: [{ day: '2026-12-27', isRight: true }],
  ...NO,
}
const character: TrainingItem = {
  training: 'characters',
  item: '请',
  answers: [],
  isSoon: true,
  isLeftOut: false,
}

const mixUp: TrainingItem = {
  training: 'mix-ups',
  item: '买|卖',
  answers: [{ day: '2026-12-29', asked: '买', isRight: false }],
  ...NO,
}

const all = async (user: TestUser) =>
  (await user.request<TrainingItem[]>('GET', '/training')).body
const save = async (user: TestUser, ...items: unknown[]) =>
  (await user.request('PUT', '/training', { items })).status

test('items are replaced as a whole, and sending them twice changes nothing', async () => {
  const user = await createUser()
  for (let i = 0; i < 2; i++) {
    expect(await save(user, hear, grammar, character)).toBe(200)
    expect(await all(user)).toEqual([character, grammar, hear])
  }
  const next = { ...hear, answers: [false], isLeftOut: true }
  await save(user, next)
  // hearing and speaking are apart
  await save(user, { ...hear, training: 'speak' })
  expect(await all(user)).toEqual([
    character,
    grammar,
    next,
    { ...hear, training: 'speak' },
  ])
})

test('sounds and numbers are kept apart for hearing and saying them', async () => {
  const [alice, bob] = [await createUser(), await createUser()]
  const items = [
    { training: 'numbers', item: 'large', answers: [true], ...NO },
    { training: 'say-numbers', item: 'large', answers: [false], ...NO },
    { training: 'say-sounds', item: 'zh-j', answers: [false], ...NO },
    { training: 'sounds', item: 'zh-j', answers: [true], ...NO },
  ]
  expect(await save(alice, ...items)).toBe(200)
  expect(await all(alice)).toEqual(items as TrainingItem[])
  expect(await all(bob)).toEqual([])
  expect(await save(alice, { ...items[1], item: 'zh-j' })).toBe(422)
})

test('only the common parts of characters can be trained', async () => {
  const user = await createUser()
  const water = { training: 'parts', item: '氵', answers: [true], ...NO }
  expect(await save(user, water)).toBe(200)
  expect(await all(user)).toEqual([water as TrainingItem])
  expect(await save(user, { ...water, item: '寸' })).toBe(422)
})

test('only measure words of the training can be saved', async () => {
  const [alice, bob] = [await createUser(), await createUser()]
  const long = { training: 'measure-words', item: '条', answers: [true], ...NO }
  expect(await save(alice, long)).toBe(200)
  expect(await all(alice)).toEqual([long as TrainingItem])
  expect(await all(bob)).toEqual([])
  expect(await save(alice, { ...long, item: '水' })).toBe(422)
})

test('a confused pair is kept with what was asked', async () => {
  const user = await createUser()
  const tones = { ...mixUp, item: '2-3|2-4' }
  expect(await save(user, mixUp, tones)).toBe(200)
  expect(await all(user)).toEqual([tones, mixUp])
})

test('an item without answers and choices is deleted', async () => {
  const user = await createUser()
  await save(user, hear, character)
  await save(user, { ...character, isSoon: false }, { ...hear, answers: [] })
  expect(await all(user)).toEqual([])
})

test('users have their own training, which is deleted with them', async () => {
  const [alice, bob] = [await createUser(), await createUser()]
  await save(alice, hear)
  expect(await all(bob)).toEqual([])
  await save(bob, { ...hear, answers: [] })
  expect(await all(alice)).toEqual([hear])
  rawDb.run('DELETE FROM user WHERE id = ?', [alice.id])
  const { amount } = rawDb
    .query<{ amount: number }, [string]>(
      'SELECT count(*) AS amount FROM training_items WHERE user_id = ?',
    )
    .get(alice.id)!
  expect(amount).toBe(0)
})

test.each([
  ['an unknown sound', { ...hear, item: '3-3' }],
  ['an unknown point', { ...grammar, item: 'nothing' }],
  ['a word', { ...character, item: '请问你' }],
  ['answers of another training', { ...hear, answers: grammar.answers }],
  ['a pair of one', { ...mixUp, item: '买' }],
  ['a pair without what was asked', { ...mixUp, answers: grammar.answers }],
  ['too many answers', { ...hear, answers: Array(9).fill(true) }],
])('%s is refused', async (_, item) => {
  const user = await createUser()
  expect(await save(user, hear, item)).toBe(422)
  expect(await all(user)).toEqual([])
})
