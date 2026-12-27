import type { TaggableWord } from '@/lib/tags/tagging'
import { findOrphans } from '@/server/db/orphans'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import type { TagDto } from './tags.schema'

type Tag = TagDto.Output.Get

let alice: TestUser
let bob: TestUser
let tag: Tag

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const created = await alice.request<Tag>('POST', '/tags', {
    name: 'food',
    color: '#ffffff',
  })
  expect(created.status).toBe(200)
  tag = created.body
})

test('responses do not expose the owner', () => {
  expect(tag).not.toHaveProperty('userId')
})

test('other users cannot read, change or delete a tag', async () => {
  const path = `/tags/${tag.id}`
  expect((await bob.request('GET', path)).status).toBe(404)
  expect((await bob.request('PUT', path, { name: 'stolen' })).status).toBe(404)
  await bob.request('DELETE', path)

  expect((await alice.request<Tag>('GET', path)).body.name).toBe('food')
  expect((await bob.request<Tag[]>('GET', '/tags')).body).toEqual([])
})

test('names are unique per user', async () => {
  const other = await alice.request<Tag>('POST', '/tags', { name: 'drinks' })
  const renamed = await alice.request('PUT', `/tags/${other.body.id}`, {
    name: 'food',
  })
  expect(renamed.status).toBe(409)
  expect((await bob.request('POST', '/tags', { name: 'food' })).status).toBe(
    200,
  )
})

test('deleting a tag keeps the cards that had it', async () => {
  const { body: phrases } = await alice.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('茶', 'cha2', 'tea')] },
  )
  const { body: tag } = await alice.request<Tag>('POST', '/tags', {
    name: 'gone',
  })
  const { body: card } = await alice.request<{ id: number; tags: Tag[] }>(
    'POST',
    '/flashcards',
    { phraseId: phrases[0].id, tagNames: ['gone'] },
  )
  expect(card.tags).toHaveLength(1)

  await alice.request('DELETE', `/tags/${tag.id}`)
  const after = await alice.request<{ tags: Tag[] }>(
    'GET',
    `/flashcards/${card.id}`,
  )
  expect(after.status).toBe(200)
  expect(after.body.tags).toEqual([])
  expect(findOrphans()).toEqual([])
})

test('a deleted tag can be restored, only to own cards that still exist', async () => {
  const { body: phrases } = await alice.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        phraseInput('桃', 'tao2', 'peach'),
        phraseInput('梨', 'li2', 'pear'),
      ],
    },
  )
  const look = { name: 'fruit', color: '#123456', emoji: '🍐' }
  const { body: fruit } = await alice.request<Tag>('POST', '/tags', look)
  const add = async (user: TestUser, index: number, tagNames: string[]) =>
    (
      await user.request<{ id: number }>('POST', '/flashcards', {
        phraseId: phrases[index]!.id,
        tagNames,
      })
    ).body.id
  const kept = await add(alice, 0, ['fruit'])
  const removed = await add(alice, 1, ['fruit'])
  const bobs = await add(bob, 0, [])

  const { body } = await alice.request<{ flashcardIds: number[] }>(
    'DELETE',
    `/tags/${fruit.id}`,
  )
  expect(body.flashcardIds.toSorted()).toEqual([kept, removed].toSorted())
  await alice.request('DELETE', `/flashcards/${removed}`)

  const restore = () =>
    alice.request('POST', '/tags/assign', {
      tags: [{ ...look, flashcardIds: [...body.flashcardIds, bobs] }],
    })
  expect((await restore()).status).toBe(204)
  expect((await restore()).status).toBe(204) // twice changes nothing
  const tagsOf = async (user: TestUser, id: number) =>
    (await user.request<{ tags: Tag[] }>('GET', `/flashcards/${id}`)).body.tags
  expect(await tagsOf(alice, kept)).toMatchObject([look])
  expect(await tagsOf(bob, bobs)).toEqual([])
  expect(findOrphans()).toEqual([])
})

test('tags are added to own words that fit a filter, and others stay', async () => {
  const user = await createUser()
  const { body: food } = await user.request<Tag>('POST', '/tags', {
    name: 'food',
    color: '#123456',
  })
  const add = async (
    phrase: ReturnType<typeof phraseInput>,
    tagNames: string[],
  ) => {
    const { body: phrases } = await user.request<{ id: number }[]>(
      'POST',
      '/dictionary/phrases',
      { phrases: [phrase] },
    )
    const { body } = await user.request<{ id: number }>('POST', '/flashcards', {
      phraseId: phrases[0]!.id,
      tagNames,
    })
    return body.id
  }
  const tofu = await add(phraseInput('豆腐', 'dou4fu5', 'tofu'), ['food'])
  const fever = await add(
    phraseInput('发烧', 'fa1shao1', 'to have a fever'),
    [],
  )
  const list = async (asker: TestUser, cards: object = {}) =>
    (
      await asker.request<TaggableWord[]>(
        'POST',
        '/flashcards/for-tagging',
        cards,
      )
    ).body
  expect(await list(user, { untagged: true })).toEqual([
    {
      id: fever,
      charText: '发烧',
      pinyinText: 'fa1shao1',
      meaning: 'to have a fever',
      tagIds: [],
    },
  ])
  expect(await list(await createUser())).toEqual([])

  const assigned = await user.request('POST', '/tags/assign', {
    tags: [
      { name: 'food', color: '#ffffff', flashcardIds: [fever] },
      {
        name: 'new',
        color: '#ffffff',
        emoji: null,
        flashcardIds: [tofu, fever],
      },
    ],
  })
  expect(assigned.status).toBe(204)
  const words = await list(user)
  expect(words.map(({ tagIds }) => tagIds.length)).toEqual([2, 2])
  const { body: tags } = await user.request<Tag[]>('GET', '/tags')
  expect(tags.map(({ name }) => name).toSorted()).toEqual(['food', 'new'])
  expect(tags).toContainEqual(food) // keeps its look
})

test('an emoji can be removed again', async () => {
  const { body } = await alice.request<Tag>('POST', '/tags', {
    name: 'animals',
    emoji: '🐼',
  })
  const updated = await alice.request<Tag>('PUT', `/tags/${body.id}`, {
    name: 'animals',
    emoji: null,
  })
  expect(updated.status).toBe(200)
  expect(updated.body.emoji).toBeNull()
})

test('tags can be merged into one of them, and separated again', async () => {
  const user = await createUser()
  const { body: phrases } = await user.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        phraseInput('米饭', 'mi3fan4', 'cooked rice'),
        phraseInput('面条', 'mian4tiao2', 'noodles'),
      ],
    },
  )
  const create = async (name: string) =>
    (await user.request<Tag>('POST', '/tags', { name })).body
  const meals = await create('meals')
  const dishes = await create('dishes')
  const add = async (index: number, tagNames: string[]) =>
    (
      await user.request<{ id: number }>('POST', '/flashcards', {
        phraseId: phrases[index]!.id,
        tagNames,
      })
    ).body.id
  const both = await add(0, ['meals', 'dishes'])
  const one = await add(1, ['dishes'])
  const namesOf = async (id: number) =>
    (await user.request<{ tags: Tag[] }>('GET', `/flashcards/${id}`)).body.tags
      .map(({ name }) => name)
      .toSorted()

  const body = { ids: [meals.id, dishes.id], into: meals.id }
  expect((await bob.request('POST', '/tags/merge', body)).status).toBe(404)
  // a foreign tag among the others is left alone
  const { body: merged } = await user.request<TagDto.Output.Merged>(
    'POST',
    '/tags/merge',
    { ...body, ids: [...body.ids, tag.id] },
  )
  expect((await alice.request('GET', `/tags/${tag.id}`)).status).toBe(200)
  expect(merged.added).toEqual([one])
  expect(await namesOf(both)).toEqual(['meals'])
  expect(await namesOf(one)).toEqual(['meals'])
  expect((await user.request<Tag[]>('GET', '/tags')).body).toHaveLength(1)

  await user.request('POST', '/tags/assign', { tags: merged.tags })
  await user.request('PUT', '/flashcards/many/tag', {
    ids: merged.added,
    tagId: meals.id,
    isOn: false,
  })
  expect(await namesOf(both)).toEqual(['dishes', 'meals'])
  expect(await namesOf(one)).toEqual(['dishes'])
  expect(findOrphans()).toEqual([])
})
