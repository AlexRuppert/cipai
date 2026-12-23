// Runs the browser API clients against the real server app, in-process.
import { app, createUser, phraseInput, type TestUser } from '@/test/api'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { afterAll, beforeAll, beforeEach, expect, mock, test } from 'bun:test'

const toastError = mock((_options: { description: string }) => {})
mock.module('@/components/Toaster.svelte', () => ({
  toaster: { error: toastError },
}))

const store = new Map<string, string>()
const fakeCache = {
  match: async (key: string) =>
    store.has(key) ? new Response(store.get(key)) : undefined,
  put: async (key: string, response: Response) => {
    store.set(key, await response.text())
  },
  delete: async (key: string) => store.delete(key),
}

const originalFetch = globalThis.fetch
let user: TestUser

beforeAll(async () => {
  user = await createUser()
  const location = { origin: 'http://localhost' }
  Object.assign(globalThis, {
    window: { location },
    location,
    caches: { open: async () => fakeCache },
    fetch: async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init)
      request.headers.set('cookie', user.cookie)
      return app.handle(request)
    },
  })
})

afterAll(() => {
  globalThis.fetch = originalFetch
  for (const name of ['window', 'location', 'caches']) {
    Reflect.deleteProperty(globalThis, name)
  }
})

beforeEach(() => {
  store.clear()
  toastError.mockClear()
})

test('adding an AI result the server does not know creates phrase and card', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const aiPhrase: PhraseDto.Output.Get = {
    id: 0,
    key: '新词-xin1ci2',
    charText: '新词',
    pinyinText: 'xin1ci2',
    type: 'word',
    source: 'LLM',
    hsk: 999999,
    rank: 999999,
    definitions: ['new word'],
    measureWord: null,
    example: undefined,
    segments: [],
  }

  const card = await FlashcardsApi.createFlashcard(aiPhrase)
  expect(toastError).not.toHaveBeenCalled()
  expect(card?.phrase.charText).toBe('新词')
  expect(card?.phrase.source).toBe('LLM')

  const again = await FlashcardsApi.createFlashcard(aiPhrase)
  expect(again?.id).toBe(card!.id)
})

test('batch lookups match items by key and omit unknown keys', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  await LocalDictionaryApi.addPhrases([
    phraseInput('山', 'shan1', 'mountain'),
    phraseInput('水', 'shui3', 'water'),
  ])
  const keys = ['水-shui3', '没有-mei2you3', '山-shan1']

  for (const source of ['server', 'cache']) {
    const phrases = await LocalDictionaryApi.getPhrases(keys)
    expect([source, ...phrases.map((p) => p.charText)]).toEqual([
      source,
      '水',
      '山',
    ])
  }
})

test('all readings of a character are returned', async () => {
  const { CharactersService } =
    await import('@/server/api/dictionary/characters/characters.service')
  const { LocalDictionaryApi } = await import('./dictionary')
  await CharactersService.addCharacters(
    ['hang2', 'xing2'].map((pinyin) => ({
      char: '行',
      trad: '行',
      pinyin,
      definitions: [pinyin],
    })),
  )
  const readings = await LocalDictionaryApi.getCharactersPinyin(['行'])
  expect(readings.map((r) => r.pinyin).sort()).toEqual(['hang2', 'xing2'])
})
