import { MAX_TEXT_LENGTH } from '@/lib/reader/reading'
import {
  createUser,
  phraseInput,
  segmentInput,
  type TestUser,
} from '@/test/api'
import { beforeAll, describe, expect, test } from 'bun:test'
import type { ReaderDto } from './reader.schema'

let alice: TestUser
let bob: TestUser
const ids: Record<string, number> = {}

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const { body } = await alice.request<{ id: number; key: string }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        phraseInput('狐狸', 'hu2 li5', 'fox'),
        phraseInput('松鼠', 'song1 shu3', 'squirrel'),
        phraseInput('追赶', 'zhui1 gan3', 'to chase'),
        {
          ...phraseInput(
            '狐狸追赶松鼠',
            'hu2li5zhui1gan3song1shu3',
            'a sentence',
          ),
          segments: [segmentInput('狐狸', 'hu2 li5', 'fox', 0)],
        },
      ],
    },
  )
  for (const { id, key } of body) ids[key.split('-')[0]!] = id
})

const read = async (user: TestUser, text: string) =>
  (await user.request<ReaderDto.Output>('POST', '/reader', { text })).body
const find = async (user: TestUser, charText: string) =>
  (await read(user, charText)).words.find((w) => w.charText === charText)!

describe('reading a text', () => {
  test('cuts it into words, but not into sentences others added', async () => {
    const { tokens, words } = await read(alice, '狐狸追赶松鼠。\nHi')
    expect(tokens).toEqual([
      { text: '狐狸', wordIds: [ids['狐狸']!] },
      { text: '追赶', wordIds: [ids['追赶']!] },
      { text: '松鼠', wordIds: [ids['松鼠']!] },
      { text: '。\nHi' },
    ])
    expect(words).toHaveLength(3)
    expect(words[0]).toMatchObject({ level: null, isKnown: false })
  })

  test('shows the level of the cards of this user only', async () => {
    const card = await alice.request<{ id: number }>('POST', '/flashcards', {
      phraseId: ids['狐狸'],
    })
    expect(await find(alice, '狐狸')).toMatchObject({
      level: 0,
      hasFlashcards: true,
    })
    await alice.request('POST', `/flashcards/${card.body.id}/reviews`, {
      ratings: [{ direction: 'hanzi_to_meaning', rating: 'good', reps: 0 }],
    })
    expect((await find(alice, '狐狸')).level).toBeGreaterThan(0)
    expect(await find(bob, '狐狸')).toMatchObject({
      level: null,
      hasFlashcards: false,
    })
  })

  test('refuses an empty or too long text', async () => {
    for (const text of ['', '好'.repeat(MAX_TEXT_LENGTH + 1)]) {
      expect((await alice.request('POST', '/reader', { text })).status).toBe(
        422,
      )
    }
    const longest = { text: '狐狸。'.repeat(MAX_TEXT_LENGTH / 4) }
    expect((await alice.request('POST', '/reader', longest)).status).toBe(200)
  })
})

describe('words that are known without a card', () => {
  const setKnown = (user: TestUser, isKnown: boolean, ...names: string[]) =>
    user.request('PUT', '/reader/known', {
      phraseIds: names.map((name) => ids[name] ?? -1),
      isKnown,
    })

  test('are remembered for this user, until taken back', async () => {
    const saved = await setKnown(alice, true, '松鼠', '松鼠', 'missing')
    expect(saved.status).toBe(200)
    expect((await find(alice, '松鼠')).isKnown).toBe(true)
    expect((await find(bob, '松鼠')).isKnown).toBe(false)

    await setKnown(bob, false, '松鼠')
    expect((await find(alice, '松鼠')).isKnown).toBe(true)
    await setKnown(alice, false, '松鼠')
    expect((await find(alice, '松鼠')).isKnown).toBe(false)
  })
})

describe('adding several words', () => {
  const add = (user: TestUser, body: object) =>
    user.request<{ count: number }>('POST', '/flashcards/many', body)

  test('creates one card for each new word, in this order, with own tags', async () => {
    await bob.request('POST', '/tags', { name: 'text' })
    await alice.request('POST', '/tags', { name: 'of alice' })
    const { id: before } = (
      await bob.request<{ id: number }>('POST', '/flashcards', {
        phraseId: ids['追赶'],
      })
    ).body
    const { body } = await add(bob, {
      phraseIds: ['松鼠', '追赶', '狐狸', '松鼠'].map((name) => ids[name]),
      tagNames: ['text', 'of alice'],
    })
    expect(body).toEqual({ count: 2 })

    type Card = {
      id: number
      phrase: { charText: string }
      tags: { name: string }[]
      directions: unknown[]
    }
    const { items } = (
      await bob.request<{ items: Card[] }>('GET', '/flashcards')
    ).body
    const cards = items.toSorted((a, b) => a.id - b.id)
    expect(cards.map(({ phrase }) => phrase.charText)).toEqual([
      '追赶',
      '松鼠',
      '狐狸',
    ])
    expect(cards.map(({ tags }) => tags.map(({ name }) => name))).toEqual([
      [], // it was there before
      ['text'],
      ['text'],
    ])
    expect(cards[0]!.id).toBe(before)
    expect(cards.every(({ directions }) => directions.length === 5)).toBe(true)
  })

  test('uses the skills for new words and ignores unknown ids', async () => {
    const user = await createUser()
    await user.request('PATCH', '/settings', { newWordSkills: ['Read'] })
    const phraseIds = [ids['狐狸'], -1]
    expect((await add(user, { phraseIds })).body).toEqual({ count: 1 })
    const { items } = (
      await user.request<{
        items: { directions: { isActive: boolean }[] }[]
      }>('GET', '/flashcards')
    ).body
    expect(items[0]!.directions.filter((d) => d.isActive)).toHaveLength(2)
    expect((await add(user, { phraseIds: [] })).status).toBe(422)
  })
})
