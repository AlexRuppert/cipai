// Who may use the API and what it accepts, for every endpoint, including future ones.
import { AI_SOURCE } from '@/server/db/schema'
import { rawDb } from '@/server/db/connection'
import { app, createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, describe, expect, test } from 'bun:test'

const routes = app.routes
  .filter(({ path }) => path.startsWith('/api/') && !path.includes('/auth/'))
  .map(({ method, path }) => ({ method, path: path.replace('/api', '') }))

let alice: TestUser
let bob: TestUser
let cardId: number
let tagId: number
let textId: number
let listId: number
let sentenceId: number

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const { body: phrases } = await alice.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('门禁', 'men2 jin4', 'access control')] },
  )
  const tag = await alice.request<{ id: number }>('POST', '/tags', {
    name: 'mine',
  })
  tagId = tag.body.id
  const card = await alice.request<{ id: number }>('POST', '/flashcards', {
    phraseId: phrases[0]!.id,
    tagNames: ['mine'],
  })
  cardId = card.body.id
  const text = await alice.request<{ id: number }>('POST', '/reader/texts', {
    content: '门禁',
  })
  textId = text.body.id
  const list = await alice.request<{ id: number }>('POST', '/word-lists', {
    name: 'mine',
    words: [{ charText: '门禁' }],
  })
  listId = list.body.id
  const sentences = await alice.request<{ id: number }[]>(
    'POST',
    '/grammar/sentences',
    { sentences: [{ point: 'ba', marked: '门禁|men2jin4', en: 'x' }] },
  )
  sentenceId = sentences.body[0]!.id
})

test('every endpoint requires a session, before it looks at the request', async () => {
  expect(routes.length).toBeGreaterThan(20)
  for (const { method, path } of routes) {
    const response = await app.handle(
      new Request(`http://localhost/api${path.replace(':id', '1')}`, {
        method,
        headers: { 'content-type': 'application/json' },
        body: method === 'GET' ? undefined : '{}',
      }),
    )
    expect(`${method} ${path} ${response.status}`).toBe(`${method} ${path} 401`)
  }
})

/** A valid request for each endpoint that names a record. Add new endpoints here. */
const BODIES: Record<string, unknown> = {
  'GET /flashcards/:id': undefined,
  'DELETE /flashcards/:id': undefined,
  'POST /flashcards/:id/reviews': {
    ratings: [{ direction: 'hanzi_to_meaning', rating: 'good', reps: 0 }],
  },
  'POST /flashcards/:id/reviews/undo': {
    answers: [{ direction: 'hanzi_to_meaning', reps: 1 }],
  },
  'POST /flashcards/:id/reset': undefined,
  'PUT /flashcards/:id/note': { note: 'stolen', before: null },
  'PUT /flashcards/:id/skills': { skills: ['Read'] },
  'POST /flashcards/:id/tags': { tagIds: [] },
  'DELETE /flashcards/:id/tags': { tagIds: [] },
  'GET /tags/:id': undefined,
  'PUT /tags/:id': { name: 'stolen' },
  'DELETE /tags/:id': undefined,
  'DELETE /grammar/sentences/:id': undefined,
  'GET /reader/texts/:id': undefined,
  'PUT /reader/texts/:id': { content: 'stolen' },
  'GET /reader/texts/:id/help': undefined,
  'PUT /reader/texts/:id/help': { explanations: [] },
  'PUT /reader/texts/:id/explanations': { sentence: 'x', explanation: null },
  'PUT /reader/texts/:id/finished': { isFinished: true },
  'PUT /reader/texts/:id/keep': undefined,
  'DELETE /reader/texts/:id': undefined,
  'GET /walking/text/:id': undefined,
  'GET /word-lists/:id/words': undefined,
  'PUT /word-lists/:id': { name: 'stolen' },
  'POST /word-lists/:id/words': { words: [{ charText: '偷' }] },
  'PUT /word-lists/:id/words/move': { wordIds: [1], to: 1 },
  'PUT /word-lists/:id/words/reading': {
    wordId: 1,
    charText: '偷',
    pinyinText: 'tou1',
  },
  'DELETE /word-lists/:id/words': { wordIds: [1] },
  'DELETE /word-lists/:id': undefined,
}

test('no endpoint reads or changes a record of another user', async () => {
  const named = routes
    .filter(({ path }) => path.includes(':id'))
    .map(({ method, path }) => `${method} ${path}`)
  expect(named.toSorted()).toEqual(Object.keys(BODIES).toSorted())

  const state = async () => [
    (await alice.request('GET', `/flashcards/${cardId}`)).body,
    (await alice.request('GET', '/tags')).body,
    (await alice.request('GET', '/grammar/sentences')).body,
    (await alice.request('GET', '/reader/texts')).body,
    (await alice.request('GET', '/word-lists')).body,
    (await alice.request('GET', `/word-lists/${listId}/words`)).body,
  ]
  const before = await state()
  for (const [route, body] of Object.entries(BODIES)) {
    const [method, path] = route.split(' ') as [string, string]
    const ids = {
      flashcards: cardId,
      tags: tagId,
      grammar: sentenceId,
      reader: textId,
      walking: textId,
      'word-lists': listId,
    }
    const id = ids[path.split('/')[1] as keyof typeof ids]
    const { status } = await bob.request(
      method,
      path.replace(':id', `${id}`),
      body,
    )
    // deleting a tag that is not there succeeds
    expect(`${route} ${status}`).toBe(
      `${route} ${route === 'DELETE /tags/:id' ? 204 : 404}`,
    )
  }
  expect(await state()).toEqual(before)
})

test('using the app keeps the user signed in', async () => {
  const user = await createUser()
  const open = () =>
    app.handle(
      new Request('http://localhost/api/settings', {
        headers: { cookie: user.cookie },
      }),
    )
  expect((await open()).headers.getSetCookie()).toEqual([])
  const { expires_at } = rawDb
    .query<{ expires_at: number }, [string]>(
      'SELECT expires_at FROM session WHERE user_id = ?',
    )
    .get(user.id)!
  const days = (expires_at - Date.now()) / 86_400_000
  expect(days).toBeGreaterThan(29)
  expect(days).toBeLessThan(31)
  // from when a login lasted only seven days
  const at = Date.now() + 2 * 86_400_000
  rawDb.run('UPDATE session SET expires_at = ? WHERE user_id = ?', [
    at,
    user.id,
  ])
  const response = await open()
  expect(response.status).toBe(200)
  const cookies = response.headers.getSetCookie().join()
  expect(cookies).toContain('session_token=')
  expect(cookies).toContain(`Max-Age=${30 * 86_400}`)
})

describe('unusual input', () => {
  const search = (text: string) =>
    alice.request<{ charText: string }[]>(
      'GET',
      `/dictionary/search?q=${encodeURIComponent(text)}`,
    )

  test.each([
    ['a NUL character', '\0'],
    ['quotes and operators', `" OR 1=1 NEAR( * ' --`],
    ['an emoji', '😀'],
    ['a very long text', 'a'.repeat(60_000)],
    ['a very long Chinese text', '测'.repeat(60_000)],
  ])('a search for %s finds nothing', async (_, text) => {
    expect(await search(text)).toMatchObject({ status: 200, body: [] })
    const query = encodeURIComponent(text)
    const library = await alice.request(
      'GET',
      `/flashcards?phraseQuery=${query}`,
    )
    expect(library.status).toBe(200)
    expect((await alice.request('GET', `/tags?name=${query}`)).status).toBe(200)
  })

  test('% and _ are searched as they are', async () => {
    expect((await search('门禁')).body).toHaveLength(1)
    for (const text of ['门%', '门_', '门\\']) {
      expect((await search(text)).body).toEqual([])
    }
    for (const text of ['%', 'm_ne']) {
      const query = encodeURIComponent(text)
      expect((await alice.request('GET', `/tags?name=${query}`)).body).toEqual(
        [],
      )
    }
  })

  test('tags need a visible name and a color', async () => {
    for (const tag of [
      { name: '' },
      { name: '  ' },
      { name: '\0' },
      { name: 'x'.repeat(1000) },
      { name: 'a', color: 'red;background:url(x)' },
      { name: 'a', emoji: 'x'.repeat(1000) },
    ]) {
      expect((await alice.request('POST', '/tags', tag)).status).toBe(422)
      expect((await alice.request('PUT', `/tags/${tagId}`, tag)).status).toBe(
        422,
      )
    }
    for (const nothing of [{}, { id: 5, userId: bob.id }]) {
      const path = `/tags/${tagId}`
      expect((await alice.request('PUT', path, nothing)).status).toBe(200)
      expect((await alice.request('GET', path)).status).toBe(200)
    }
  })

  test('no user can pass an entry off as one of the dictionary, or change one', async () => {
    const add = (phrase: object) =>
      alice.request<{ id: number; key: string }[]>(
        'POST',
        '/dictionary/phrases',
        {
          phrases: [phrase],
        },
      )
    expect((await add(phraseInput('', '', ''))).status).toBe(422)
    await add({
      ...phraseInput('冒牌', 'mao4 pai2', 'fake'),
      source: 'CC-CEDICT',
    })
    const [fake] = (await search('冒牌')).body as { source?: string }[]
    expect(fake!.source).toBe(AI_SOURCE)

    const part = { ...phraseInput('门', 'men2', 'door'), order: 0, pos: 'noun' }
    await add({ ...phraseInput('门禁', 'men2 jin4', 'x'), segments: [part] })
    const [entry] = (await search('门禁')).body as { segments?: unknown[] }[]
    expect(entry!.segments).toEqual([])
  })

  test('thousands of ids are fine', async () => {
    const tagIds = Array.from({ length: 40_000 }, (_, i) => -i)
    const path = `/flashcards/${cardId}/tags`
    expect((await alice.request('POST', path, { tagIds })).status).toBe(200)
  })
})
