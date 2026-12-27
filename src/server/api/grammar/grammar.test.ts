import type { SavedSentence } from '@/lib/grammar/own-sentences'
import type { ServerBackup } from '@/lib/transfer/backup'
import { createUser, type TestUser } from '@/test/api'
import { beforeEach, describe, expect, test } from 'bun:test'

let alice: TestUser
let bob: TestUser

beforeEach(async () => {
  alice = await createUser()
  bob = await createUser()
})

const states = async (user: TestUser) =>
  (await user.request('GET', '/grammar/states')).body
const change = (user: TestUser, id: string, state?: string | null) =>
  user.request('PUT', '/grammar/states', { changes: [{ id, state }] })

test('a point can be learned, known, learned again and new again', async () => {
  expect(await states(alice)).toEqual([])
  for (const state of ['learning', 'known', 'learning']) {
    const { body } = await change(alice, 'ba', state)
    expect(body).toEqual([{ id: 'ba', state }])
  }
  await change(alice, 'ba', null)
  expect(await states(alice)).toEqual([])
})

test('each user has their own', async () => {
  await change(alice, 'ba', 'known')
  await change(bob, 'ba', 'learning')
  await change(bob, 'bei', null)
  expect(await states(alice)).toEqual([{ id: 'ba', state: 'known' }])
  await change(bob, 'ba', null)
  expect(await states(alice)).toEqual([{ id: 'ba', state: 'known' }])
})

test('refuses unknown points and states', async () => {
  expect((await change(alice, 'nonsense', 'known')).status).toBe(422)
  expect((await change(alice, 'ba', 'forgotten')).status).toBe(422)
  expect((await change(alice, 'ba')).status).toBe(422)
  expect(await states(alice)).toEqual([])
})

test('a backup adds what the app does not know better', async () => {
  await change(alice, 'ba', 'known')
  await change(alice, 'bei', 'learning')
  const { grammar } = (
    await alice.request<ServerBackup>('GET', '/flashcards/backup')
  ).body
  expect(grammar).toEqual([
    { point: 'ba', state: 'known' },
    { point: 'bei', state: 'learning' },
  ])

  await change(bob, 'ba', 'learning')
  const { body } = await bob.request('POST', '/flashcards/backup', {
    grammar: [...grammar, { point: 'gone', state: 'known' }],
  })
  expect(body).toMatchObject({ damaged: 1 })
  expect(await states(bob)).toEqual([
    { id: 'ba', state: 'learning' },
    { id: 'bei', state: 'learning' },
  ])
})

describe('own sentences', () => {
  const NAMES = '一二三四五六七八九十'
  const sentence = (point: string, name: string) => ({
    point,
    marked: `我|wo3 把|ba3|把 书${name}|shu1yi1|object 看|kan4|verb 完|wan2|result 了|le5|了 。`,
    en: 'I finished the book.',
    gap: { word: '把', wrong: ['很|hen3', '在|zai4', '被|bei4'] },
  })
  const all = async (user: TestUser) =>
    (await user.request<SavedSentence[]>('GET', '/grammar/sentences')).body
  const add = (user: TestUser, sentences: unknown[]) =>
    user.request<SavedSentence[]>('POST', '/grammar/sentences', { sentences })

  test('are saved once and belong to one user', async () => {
    const first = sentence('ba', '一')
    const { body } = await add(alice, [first, first])
    expect(body).toEqual([{ ...first, id: expect.any(Number) }])
    expect((await add(alice, [first])).body).toEqual([])
    expect(await all(alice)).toEqual(body)
    expect(await all(bob)).toEqual([])

    const path = `/grammar/sentences/${body[0]!.id}`
    expect((await bob.request('DELETE', path)).status).toBe(404)
    expect(await all(alice)).toHaveLength(1)
    await alice.request('DELETE', path)
    expect(await all(alice)).toEqual([])
  })

  test('have room for ten of each point', async () => {
    const ten = [...NAMES].map((name) => sentence('ba', name))
    expect((await add(alice, ten)).body).toHaveLength(10)
    const { body } = await add(alice, [
      sentence('ba', '百'),
      sentence('bei', '百'),
    ])
    expect(body.map(({ point }) => point)).toEqual(['bei'])
  })

  test('are refused if they cannot be used', async () => {
    const good = sentence('ba', '一')
    for (const bad of [
      { ...good, point: 'nonsense' },
      { ...good, marked: '我把书看完了。' },
      { ...good, en: ' ' },
      { ...good, gap: { word: '把', wrong: ['很'] } },
    ])
      expect((await add(alice, [bad])).status).toBe(422)
    const { gap: _, ...withoutGap } = good
    expect((await add(alice, [withoutGap])).body).toHaveLength(1)
  })

  test('are part of a backup', async () => {
    const own = [sentence('ba', '一'), sentence('bei', '二')]
    await add(alice, own)
    const { grammarSentences } = (
      await alice.request<ServerBackup>('GET', '/flashcards/backup')
    ).body
    expect(grammarSentences).toMatchObject(own)

    await add(
      bob,
      [...NAMES].map((name) => sentence('ba', `${name}${name}`)),
    )
    const load = () =>
      bob.request('POST', '/flashcards/backup', {
        grammarSentences: [...grammarSentences, { point: 'ba' }],
      })
    expect((await load()).body).toMatchObject({
      sentences: 1,
      noRoomSentences: 1,
      damaged: 1,
    })
    expect((await load()).body).toMatchObject({ sentences: 0 })
    expect(await all(bob)).toHaveLength(11)
  })
})
