import { createUser, type TestUser } from '@/test/api'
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
