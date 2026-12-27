import { rawDb } from '@/server/db/connection'
import { findOrphans } from '@/server/db/orphans'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeEach, expect, test } from 'bun:test'
import type { FlashcardDto, SelectionDto } from './flashcards.schema'

type Card = FlashcardDto.Output.Get

const WORDS = [
  ['狐狸', 'hu2li5', 'fox'],
  ['松鼠', 'song1shu3', 'squirrel'],
  ['乌龟', 'wu1gui1', 'tortoise'],
] as const

let alice: TestUser
let bob: TestUser
/** Of Alice, in the order of the words. */
let ids: number[]
let bobs: number

const get = async (id: number, user = alice) =>
  (await user.request<Card>('GET', `/flashcards/${id}`)).body
const many = <T>(method: string, path: string, body: object, user = alice) =>
  user.request<T>(method, `/flashcards/many/${path}`, body)
const summary = async (chosen = ids, user = alice) =>
  (await many<SelectionDto>('POST', 'summary', { ids: chosen }, user)).body
const rate = (id: number, user = alice) =>
  user.request('POST', `/flashcards/${id}/reviews`, {
    ratings: [{ direction: 'hanzi_to_meaning', rating: 'good', reps: 0 }],
  })
const createTag = async (name: string, user = alice) =>
  (await user.request<{ id: number }>('POST', '/tags', { name })).body.id
const createList = async (body: object, user = alice) =>
  (await user.request<{ id: number }>('POST', '/word-lists', body)).body.id

beforeEach(async () => {
  alice = await createUser()
  bob = await createUser()
  const { body: phrases } = await alice.request<{ id: number; key: string }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: WORDS.map((word) => phraseInput(word[0], word[1], word[2])) },
  )
  const add = async (index: number, user: TestUser) => {
    const [charText] = WORDS[index]!
    const { id } = phrases.find(({ key }) => key.startsWith(charText))!
    return (await user.request<Card>('POST', '/flashcards', { phraseId: id }))
      .body.id
  }
  ids = [await add(0, alice), await add(1, alice), await add(2, alice)]
  bobs = await add(0, bob)
})

test('all words that fit can be selected, also those that are due', async () => {
  const find = async (query: string, user = alice) =>
    (
      await user.request<number[]>('GET', `/flashcards/many/ids${query}`)
    ).body.toSorted()
  expect(await find('')).toEqual(ids.toSorted())
  expect(await find('?phraseQuery=fox')).toEqual([ids[0]!])
  expect(await find('', bob)).toEqual([bobs])

  await rate(ids[0]!)
  rawDb.run(
    "UPDATE flashcard_directions SET due = '2090-01-01T00:00:00.000Z' WHERE flashcard_id = ?",
    [ids[0]!],
  )
  expect(await find('?dueInDays=7')).toEqual(ids.slice(1).toSorted())
})

test('a selection says what its words have and could lose', async () => {
  const tag = await createTag('animals')
  await many('PUT', 'tag', { ids: ids.slice(0, 2), tagId: tag, isOn: true })
  const book = await createList({ name: 'Book' })
  const lesson = await createList({ name: 'Lesson', parentId: book })
  await many('PUT', 'list', { ids: [ids[1]], listId: lesson, isOn: true })
  await rate(ids[0]!)
  await alice.request('PUT', `/flashcards/${ids[2]}/note`, {
    note: 'slow',
    before: null,
  })
  await many('PUT', 'skills', { ids: [ids[2]], skills: [] })

  expect(await summary([...ids, bobs])).toEqual({
    total: 3,
    withProgress: 1,
    withNote: 1,
    excluded: 1,
    examples: ['狐狸', '松鼠', '乌龟'],
    tags: [{ id: tag, words: 2 }],
    lists: [{ id: lesson, words: 1 }],
  })
  expect(await summary(ids, bob)).toMatchObject({ total: 0, examples: [] })
  expect((await many('POST', 'summary', { ids: [] })).status).toBe(422)
})

test('a tag is added or removed, and only changed words are reported', async () => {
  const tagId = await createTag('animals')
  const set = (chosen: number[], isOn: boolean, user = alice) =>
    many<{ changed: number[] }>(
      'PUT',
      'tag',
      { ids: chosen, tagId, isOn },
      user,
    )
  expect((await set([ids[0]!], true)).body.changed).toEqual([ids[0]!])
  const { changed } = (await set([...ids, bobs], true)).body
  expect(changed.toSorted()).toEqual(ids.slice(1).toSorted())
  expect((await get(bobs, bob)).tags).toEqual([])
  expect((await set([bobs], true, bob)).status).toBe(404)
  expect((await set(ids, false, bob)).status).toBe(404)

  expect((await set(changed, false)).body.changed.toSorted()).toEqual(
    changed.toSorted(),
  )
  expect((await summary()).tags).toEqual([{ id: tagId, words: 1 }])
})

test('words are added to a list or removed, never twice', async () => {
  const listId = await createList({
    name: 'Forest',
    words: [{ charText: '狐狸' }], // its reading is open, but it is the same word
  })
  const set = (isOn: boolean, user = alice) =>
    many<{ changed: number[] }>('PUT', 'list', { ids, listId, isOn }, user)
  expect((await set(true, bob)).status).toBe(404)
  expect((await set(true)).body.changed).toEqual(ids.slice(1))
  expect((await set(true)).body.changed).toEqual([])
  const words = async () =>
    (
      await alice.request<{ charText: string }[]>(
        'GET',
        `/word-lists/${listId}/words`,
      )
    ).body.map(({ charText }) => charText)
  expect(await words()).toEqual(['狐狸', '松鼠', '乌龟'])
  expect((await set(false)).body.changed).toEqual(ids)
  expect(await words()).toEqual([])
})

test('many words are reset, with their history, but keep tags', async () => {
  const tagId = await createTag('animals')
  await many('PUT', 'tag', { ids, tagId, isOn: true })
  await rate(ids[0]!)
  await rate(ids[1]!)
  await rate(ids[2]!)
  await rate(bobs, bob)
  const reset = (chosen: number[]) =>
    many<{ count: number }>('POST', 'reset', { ids: chosen })
  expect((await reset([ids[0]!, ids[1]!, bobs])).body.count).toBe(2)

  const reps = async (id: number, user = alice) =>
    Math.max(...(await get(id, user)).directions.map((d) => d.reps))
  expect(await reps(ids[0]!)).toBe(0)
  expect(await reps(ids[1]!)).toBe(0)
  expect(await reps(ids[2]!)).toBe(1)
  expect(await reps(bobs, bob)).toBe(1)
  expect((await get(ids[0]!)).tags).toHaveLength(1)
  expect(findOrphans()).toEqual([])
})

test('many words are removed, but no word of another user', async () => {
  const { body: phrases } = await alice.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('穿山甲', 'chuan1shan1jia3', 'pangolin')] },
  )
  const phraseId = phrases[0]!.id
  const { body: rare } = await alice.request<Card>('POST', '/flashcards', {
    phraseId,
  })
  await alice.request('PUT', '/reader/known', {
    phraseIds: [phraseId],
    isKnown: true,
  })
  // hidden from search, and only this card still uses it
  rawDb.run('UPDATE phrases SET is_retired = 1 WHERE id = ?', [phraseId])
  // more than the parameters that one statement can have
  const strangers = Array.from({ length: 40_000 }, (_, i) => 10_000_000 + i)
  const { body } = await many<{ count: number }>('POST', 'remove', {
    ids: [ids[0], rare.id, bobs, ...strangers],
  })
  expect(body.count).toBe(2)
  expect((await alice.request('GET', `/flashcards/${ids[0]}`)).status).toBe(404)
  expect((await get(ids[2]!)).id).toBe(ids[2]!)
  expect((await get(bobs, bob)).id).toBe(bobs)
  const left = (table: string, column: string) =>
    rawDb
      .query<{ n: number }, [number]>(
        `SELECT count(*) AS n FROM ${table} WHERE ${column} = ?`,
      )
      .get(phraseId)!.n
  expect(left('known_phrases', 'phrase_id')).toBe(0)
  expect(left('phrases', 'id')).toBe(0)
  expect(findOrphans()).toEqual([])
})
