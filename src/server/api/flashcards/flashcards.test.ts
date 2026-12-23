import { app, createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, describe, expect, test } from 'bun:test'
import type { TagDto } from '../tags/tags.schema'
import type { FlashcardDto } from './flashcards.schema'

type Flashcard = FlashcardDto.Output.Get

let alice: TestUser
let bob: TestUser
let phraseIds: number[]

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const { body } = await alice.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        phraseInput('一', 'yi1', 'one'),
        phraseInput('二', 'er4', 'two'),
        phraseInput('三', 'san1', 'three'),
      ],
    },
  )
  phraseIds = body.map((phrase) => phrase.id)
})

async function addCard(user: TestUser, phraseId: number) {
  const { status, body } = await user.request<Flashcard>(
    'POST',
    '/flashcards',
    { phraseId },
  )
  expect(status).toBe(200)
  return body
}

describe('flashcards', () => {
  test('start with five directions and are reused per user and phrase', async () => {
    const card = await addCard(alice, phraseIds[0])
    expect(card.directions).toHaveLength(5)
    expect((await addCard(alice, phraseIds[0])).id).toBe(card.id)
    expect((await addCard(bob, phraseIds[0])).id).not.toBe(card.id)
  })

  test('are invisible to other users', async () => {
    const card = await addCard(alice, phraseIds[1])
    expect((await alice.request('GET', `/flashcards/${card.id}`)).status).toBe(
      200,
    )
    expect((await bob.request('GET', `/flashcards/${card.id}`)).status).toBe(
      404,
    )

    const { body } = await bob.request<Flashcard[]>('GET', '/flashcards')
    expect(body.map((c) => c.id)).not.toContain(card.id)
  })

  test("cannot be tagged by others or with another user's tag", async () => {
    const card = await addCard(alice, phraseIds[1])
    const { body: bobTag } = await bob.request<TagDto.Output.Get>(
      'POST',
      '/tags',
      {
        name: 'bob',
      },
    )
    const path = `/flashcards/${card.id}/tags`
    const body = { tagIds: [bobTag.id] }

    expect((await bob.request('POST', path, body)).status).toBe(404)
    const own = await alice.request<Flashcard>('POST', path, body)
    expect(own.body.tags).toEqual([])
  })

  test("scheduled cards are not crowded out by other users' cards", async () => {
    const busy = await createUser()
    const late = await createUser()
    for (const id of phraseIds) await addCard(busy, id)
    const card = await addCard(late, phraseIds[2])

    const { body } = await late.request<Flashcard[]>(
      'GET',
      '/flashcards/scheduled?dueInDays=7&limit=5',
    )
    expect(body.map((c) => c.id)).toEqual([card.id])
  })
})

describe('authentication', () => {
  test.each(['/flashcards', '/tags', '/dictionary/search?q=x'])(
    '%s requires a session',
    async (path) => {
      const response = await app.handle(
        new Request(`http://localhost/api${path}`),
      )
      expect(response.status).toBe(401)
    },
  )

  test('public sign-up is disabled', async () => {
    const response = await app.handle(
      new Request('http://localhost/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'x@example.test',
          name: 'x',
          password: 'password123',
        }),
      }),
    )
    expect(response.status).toBe(501)
  })
})
