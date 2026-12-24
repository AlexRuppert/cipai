import { MAX_TEXT_LENGTH } from '@/lib/reader/reading'
import { MAX_SAVED_TEXTS } from '@/lib/reader/saved-text'
import {
  createUser,
  phraseInput,
  segmentInput,
  type TestUser,
} from '@/test/api'
import { rawDb } from '@/server/db/connection'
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

describe('words that the user knows already', () => {
  const setKnown = (user: TestUser, isKnown: boolean, ...names: string[]) =>
    user.request<ReaderDto.Levels>('PUT', '/reader/known', {
      phraseIds: names.map((name) => ids[name] ?? -1),
      isKnown,
    })

  interface Card {
    id: number
    phrase: { charText: string }
    directions: { direction: string; reps: number; due: string }[]
  }
  const cards = async (user: TestUser) =>
    (await user.request<{ items: Card[] }>('GET', '/flashcards')).body.items
  const answer = (user: TestUser, card: Card, rating: string) =>
    user.request('POST', `/flashcards/${card.id}/reviews`, {
      ratings: [{ direction: 'hanzi_to_meaning', rating, reps: 1 }],
    })

  test('are added as after a first review, for this user only', async () => {
    const user = await createUser()
    const saved = await setKnown(user, true, '松鼠', '松鼠', 'missing')
    expect(saved.status).toBe(200)
    expect(saved.body[0]).toEqual({ id: ids['松鼠']!, level: 1 })
    expect(await find(user, '松鼠')).toMatchObject({
      isKnown: true,
      hasFlashcards: true,
    })
    const [card, ...others] = await cards(user)
    expect(others).toEqual([])
    // Speak and Listen follow, as after any first review
    const reviewed = card!.directions.filter(({ reps }) => reps === 1)
    expect(reviewed.map(({ direction }) => direction).toSorted()).toEqual([
      'hanzi_to_meaning',
      'hanzi_to_pinyin',
    ])
    for (const { due } of card!.directions) {
      expect(new Date(due).getTime()).toBeGreaterThan(Date.now())
    }
    expect((await find(bob, '松鼠')).isKnown).toBe(false)
  })

  test('can be taken back, which removes the card', async () => {
    const user = await createUser()
    await setKnown(user, true, '松鼠')
    await setKnown(bob, false, '松鼠')
    expect((await find(user, '松鼠')).isKnown).toBe(true)

    const { body } = await setKnown(user, false, '松鼠')
    expect(body).toEqual([{ id: ids['松鼠']!, level: null }])
    expect((await find(user, '松鼠')).isKnown).toBe(false)
    expect(await cards(user)).toEqual([])
  })

  test('keep a card that was reviewed or noted since', async () => {
    const user = await createUser()
    await setKnown(user, true, '松鼠', '狐狸')
    const [first, second] = await cards(user)
    await answer(user, first!, 'good')
    await user.request('PUT', `/flashcards/${second!.id}/note`, {
      note: 'aid',
      before: null,
    })
    await setKnown(user, false, '松鼠', '狐狸')
    expect(await cards(user)).toHaveLength(2)
  })

  test('do not change a card that was there before', async () => {
    const user = await createUser()
    await user.request('POST', '/flashcards', { phraseId: ids['松鼠'] })
    await setKnown(user, true, '松鼠')
    expect((await cards(user))[0]!.directions.every((d) => !d.reps)).toBe(true)
    await setKnown(user, false, '松鼠')
    expect(await cards(user)).toHaveLength(1)
  })

  test.each(['forgotten', 'reset', 'removed'])(
    'no longer count as known once they are %s',
    async (event) => {
      const user = await createUser()
      await setKnown(user, true, '松鼠')
      const [card] = await cards(user)
      if (event === 'forgotten') await answer(user, card!, 'again')
      else if (event === 'reset')
        await user.request('POST', `/flashcards/${card!.id}/reset`)
      else await user.request('DELETE', `/flashcards/${card!.id}`)
      expect((await find(user, '松鼠')).isKnown).toBe(false)
    },
  )

  test('are asked in the skills for new words', async () => {
    const user = await createUser()
    await user.request('PATCH', '/settings', { newWordSkills: ['Listen'] })
    await setKnown(user, true, '松鼠')
    const [card] = await cards(user)
    const reviewed = card!.directions.filter(({ reps }) => reps)
    expect(reviewed.map((d) => d.direction)).toEqual(['pinyin_to_meaning'])
  })
})

describe('saved texts', () => {
  const add = (user: TestUser, content: string) =>
    user.request<{ id: number }>('POST', '/reader/texts', { content })
  const all = async (user: TestUser) =>
    (await user.request<ReaderDto.SavedText[]>('GET', '/reader/texts')).body

  test('can be added, changed and deleted, by their user only', async () => {
    const user = await createUser()
    const { body } = await add(user, '狐狸')
    await add(user, '松鼠')
    expect(await all(bob)).toEqual([])
    const path = `/reader/texts/${body.id}`
    await Bun.sleep(2)
    await user.request('PUT', path, { content: '狐狸。' })
    expect((await all(user)).map((t) => t.content)).toEqual(['狐狸。', '松鼠'])
    expect((await user.request('DELETE', path)).status).toBeLessThan(300)
    expect((await all(user)).map((t) => t.content)).toEqual(['松鼠'])
    expect((await user.request('DELETE', path)).status).toBe(404)
  })

  test('keep the date they were added when they change', async () => {
    const user = await createUser()
    await add(user, '狐狸')
    const [added] = await all(user)
    await Bun.sleep(2)
    await user.request('PUT', `/reader/texts/${added!.id}`, {
      content: '松鼠',
    })
    const [text] = await all(user)
    expect(text!.createdAt).toEqual(added!.createdAt)
    expect(text!.updatedAt).not.toEqual(added!.updatedAt)
  })

  test('show how much of each the user knows', async () => {
    const user = await createUser()
    const other = await createUser()
    const long = '狐狸追赶松鼠。'.repeat(7)
    const { id } = (await add(user, long)).body
    await add(other, long)
    await user.request('PUT', '/reader/known', {
      phraseIds: [ids['狐狸']],
      isKnown: true,
    })
    await user.request('POST', '/flashcards', { phraseId: ids['松鼠'] })
    expect((await all(user))[0]!.amounts).toEqual({
      known: 7,
      learning: 7,
      new: 7,
    })
    expect((await all(other))[0]!.amounts).toEqual({
      known: 0,
      learning: 0,
      new: 21,
    })
    await user.request('PUT', `/reader/texts/${id}`, { content: '狐狸，嗯' })
    expect((await all(user))[0]).toMatchObject({
      amounts: { known: 1, learning: 0, new: 0 },
      pinyin: 'hu2 li5  ',
      level: null,
    })
  })

  test('from before their words were stored are split once', async () => {
    const user = await createUser()
    await add(user, '狐狸')
    const before = await all(user)
    rawDb.run('DELETE FROM reader_text_words WHERE text_id = ?', [
      before[0]!.id,
    ])
    rawDb.run('UPDATE reader_texts SET pinyin = NULL WHERE id = ?', [
      before[0]!.id,
    ])
    expect(await all(user)).toEqual(before)
    expect(before[0]!.amounts.new).toBe(1)
  })

  test('can have a title, which stays unless it is changed', async () => {
    const user = await createUser()
    const send = (method: string, path: string, body: object) =>
      user.request<{ id: number }>(method, `/reader/texts${path}`, body)
    const title = async () => (await all(user))[0]!.title
    const { id } = (await send('POST', '', { content: '狐狸', title: ' ' }))
      .body
    expect(await title()).toBeNull()
    await send('POST', '', { content: '狐狸', title: ' Fox ' })
    expect(await title()).toBe('Fox')
    await send('PUT', `/${id}`, { content: '松鼠' })
    expect(await title()).toBe('Fox')
    await send('PUT', `/${id}`, { content: '松鼠', title: '' })
    expect(await title()).toBeNull()
    const long = { content: '松鼠', title: 'x'.repeat(101) }
    expect((await send('POST', '', long)).status).toBe(422)
  })

  test('count words that are new in the dictionary once they are opened', async () => {
    const user = await createUser()
    const content = '獾狐狸'
    await add(user, content)
    await add(bob, content)
    const [before] = await all(user)
    expect(before!.amounts.new).toBe(1)
    await alice.request('POST', '/dictionary/phrases', {
      phrases: [phraseInput('獾', 'huan1', 'badger')],
    })
    await read(user, content)
    const [after] = await all(user)
    expect(after).toMatchObject({
      amounts: { known: 0, learning: 0, new: 2 },
      pinyin: 'huan1 hu2 li5',
      updatedAt: before!.updatedAt,
    })
  })

  test('need something to read that is not too long', async () => {
    for (const content of ['', ' \n', '好'.repeat(MAX_TEXT_LENGTH + 1)]) {
      expect((await add(alice, content)).status).toBe(422)
    }
  })

  test('are at most fifty, each once', async () => {
    const user = await createUser()
    for (let i = 0; i < MAX_SAVED_TEXTS; i++) await add(user, `狐狸 ${i}`)
    expect((await add(user, '松鼠')).status).toBe(409)
    // there already
    expect((await add(user, '狐狸 0')).status).toBe(200)
    expect(await all(user)).toHaveLength(MAX_SAVED_TEXTS)
    expect((await add(alice, '松鼠')).status).toBe(200)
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
