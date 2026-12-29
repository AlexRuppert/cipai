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
  const search = async (user: TestUser, query: string) =>
    (
      await user.request<ReaderDto.FoundText[]>(
        'GET',
        `/reader/texts/search?query=${encodeURIComponent(query)}`,
      )
    ).body
  const headings = async (user: TestUser) =>
    (await all(user)).map(({ heading }) => heading)

  test('can be added, changed and deleted, by their user only', async () => {
    const user = await createUser()
    const { body } = await add(user, '狐狸')
    await add(user, '松鼠')
    expect(await all(bob)).toEqual([])
    const path = `/reader/texts/${body.id}`
    await Bun.sleep(2)
    await user.request('PUT', path, { content: '狐狸。' })
    expect(await headings(user)).toEqual(['狐狸。', '松鼠'])
    expect((await user.request('GET', path)).body).toEqual({
      title: null,
      content: '狐狸。',
      origin: 'user',
      isFinished: false,
    })
    expect((await bob.request('GET', path)).status).toBe(404)
    expect((await user.request('DELETE', path)).status).toBeLessThan(300)
    expect(await headings(user)).toEqual(['松鼠'])
    expect((await user.request('DELETE', path)).status).toBe(404)
  })

  test('keep explanations of their sentences, for their user only', async () => {
    const user = await createUser()
    const { body } = await add(user, '狐狸来了。松鼠走了。')
    const path = `/reader/texts/${body.id}/explanations`
    const save = async (
      sentence: string,
      translation: string | null,
      by = user,
    ) =>
      (
        await by.request('PUT', path, {
          sentence,
          explanation: translation && { translation },
        })
      ).status
    const saved = async () =>
      Object.fromEntries(
        (
          await user.request<ReaderDto.Help>(
            'GET',
            `/reader/texts/${body.id}/help`,
          )
        ).body.explanations.map((row) => [
          row.sentence,
          row.explanation.translation,
        ]),
      )

    expect(await save('狐狸来了。', 'first')).toBe(200)
    expect(await save('狐狸来了。', 'second')).toBe(200)
    expect(await save('松鼠走了。', 'other')).toBe(200)
    expect(await save('不在这里。', 'x')).toBe(409)
    expect(await save('狐狸来了。', 'stolen', bob)).toBe(404)
    expect(await save('狐狸来了。', null, bob)).toBe(404)
    expect(await saved()).toEqual({
      '狐狸来了。': 'second',
      '松鼠走了。': 'other',
    })

    // a changed text loses those of sentences that are gone
    await user.request('PUT', `/reader/texts/${body.id}`, {
      content: '狐狸来了。松鼠睡了。',
    })
    expect(await saved()).toEqual({ '狐狸来了。': 'second' })
    expect(await save('狐狸来了。', null)).toBe(200)
    expect(await saved()).toEqual({})

    await save('松鼠睡了。', 'last')
    await user.request('DELETE', `/reader/texts/${body.id}`)
    expect(
      rawDb
        .query('SELECT * FROM reader_text_explanations WHERE text_id = ?')
        .all(body.id),
    ).toEqual([])
  })

  test('keep the parts and the grammar of an explanation', async () => {
    const user = await createUser()
    const { body } = await add(user, '狐狸来了。')
    const path = `/reader/texts/${body.id}/explanations`
    const explanation = {
      translation: 'The fox has come.',
      parts: [
        { text: '狐狸', meaning: 'the fox' },
        { text: '来了', meaning: 'has come' },
      ],
      grammar: [{ pattern: 'x', explanation: 'y', point: 'ba', at: ['来'] }],
      note: 'n',
      simple: '它来了。',
      readings: [{ word: '了', pinyin: 'le5' }],
    }
    const sentence = '狐狸来了。'
    await user.request('PUT', path, { sentence, explanation })
    const saved = await user.request('GET', `/reader/texts/${body.id}/help`)
    expect(saved.body).toEqual({
      help: null,
      explanations: [{ sentence, explanation }],
    })
  })

  test('collect help in several steps, for their user only', async () => {
    const user = await createUser()
    const content = '狐狸来了。松鼠走了。'
    const explained = (sentence: string, translation: string) => ({
      sentence,
      explanation: { translation },
    })
    const { body } = await user.request<{ id: number }>(
      'POST',
      '/reader/texts',
      {
        content,
        help: { words: [{ word: '狐狸', isKey: true }] },
        explanations: [explained('狐狸来了。', 'first')],
      },
    )
    const path = `/reader/texts/${body.id}/help`
    const saved = async () => {
      const { help, explanations } = (
        await user.request<ReaderDto.Help>('GET', path)
      ).body
      const order = (item: { sentence: string }) =>
        content.indexOf(item.sentence)
      return {
        help,
        explanations: explanations.toSorted((a, b) => order(a) - order(b)),
      }
    }
    const more = {
      help: {
        words: [{ word: '松鼠', literal: 'pine + mouse' }, { word: '猫' }],
        names: [{ name: '松鼠', who: 'a friend' }],
      },
      explanations: [
        explained('狐狸来了。', 'second'),
        explained('松鼠走了。', 'other'),
        explained('不在这里。', 'x'),
      ],
    }
    expect((await bob.request('PUT', path, more)).status).toBe(404)
    expect((await bob.request('GET', path)).status).toBe(404)
    expect((await user.request('PUT', path, more)).status).toBe(200)
    expect(await saved()).toEqual({
      help: {
        words: [
          { word: '狐狸', isKey: true },
          { word: '松鼠', literal: 'pine + mouse' },
        ],
        names: more.help.names,
      },
      explanations: more.explanations.slice(0, 2),
    })

    // a changed text loses what is no longer there
    await user.request('PUT', `/reader/texts/${body.id}`, {
      content: '狐狸来了。',
    })
    expect(await saved()).toEqual({
      help: { words: [{ word: '狐狸', isKey: true }] },
      explanations: more.explanations.slice(0, 1),
    })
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
      updatedAt: before!.updatedAt,
    })
    expect(await search(user, 'huan1hu2li5')).toHaveLength(1)
  })

  test('need something to read that is not too long', async () => {
    for (const content of ['', ' \n', '好'.repeat(MAX_TEXT_LENGTH + 1)]) {
      expect((await add(alice, content)).status).toBe(422)
    }
  })

  /** Directly in the database, which is much faster. */
  const fill = (user: TestUser, count: number) => {
    const insert = rawDb.prepare(
      `INSERT INTO reader_texts (user_id, content, pinyin, updated_at)
       VALUES (?, ?, '', '2026-01-01T00:00:00.000Z')`,
    )
    rawDb.transaction(() => {
      for (let i = 0; i < count; i++) insert.run(user.id, `狐狸 ${i}`)
    })()
  }

  test('have a limit, but are there already only once', async () => {
    const user = await createUser()
    fill(user, MAX_SAVED_TEXTS)
    expect((await add(user, '松鼠')).status).toBe(409)
    expect((await add(user, '狐狸 0')).status).toBe(200)
    expect(await all(user)).toHaveLength(MAX_SAVED_TEXTS)
    expect((await add(alice, '松鼠')).status).toBe(200)
  })

  test('are found by title, Hanzi and pinyin, for their user only', async () => {
    const user = await createUser()
    await add(user, '早上有一只很小的狐狸')
    await user.request('POST', '/reader/texts', {
      content: '松鼠',
      title: 'Squirrel',
    })
    for (const query of ['狐狸', 'huli', 'hu2 li5'])
      expect(await search(user, query)).toMatchObject([
        { heading: '早上有一只很小的狐狸' },
      ])
    expect(await search(user, 'squirr')).toMatchObject([
      { heading: 'Squirrel', excerpt: '松鼠' },
    ])
    expect(await search(await createUser(), '狐狸')).toEqual([])
  })

  test('can be finished and taken back, by their user only', async () => {
    const user = await createUser()
    const { id } = (await add(user, '狐狸')).body
    const finish = (by: TestUser, isFinished: boolean) =>
      by.request('PUT', `/reader/texts/${id}/finished`, { isFinished })
    expect((await finish(bob, true)).status).toBe(404)
    expect((await all(user))[0]!.isFinished).toBe(false)
    await finish(user, true)
    expect((await all(user))[0]!.isFinished).toBe(true)
    await finish(user, false)
    expect((await all(user))[0]!.isFinished).toBe(false)
  })

  test('can be deleted together, by their user only', async () => {
    const user = await createUser()
    const texts = ['狐狸', '松鼠', '追赶']
    const [first, second] = await Promise.all(
      texts.map(async (text) => (await add(user, text)).body.id),
    )
    const remove = (by: TestUser) =>
      by.request<{ count: number }>('POST', '/reader/texts/delete', {
        ids: [first, second],
      })
    expect((await remove(bob)).body.count).toBe(0)
    expect((await remove(user)).body.count).toBe(2)
    expect(await headings(user)).toEqual(['追赶'])
  })

  describe('of the day', () => {
    const addDaily = (user: TestUser, content: string) =>
      user.request<{ id: number }>('POST', '/reader/texts', {
        content,
        origin: 'ai',
        isDaily: true,
      })
    const keep = (user: TestUser, id: number) =>
      user.request('PUT', `/reader/texts/${id}/keep`)

    test('are replaced by the next one unless they are kept', async () => {
      const user = await createUser()
      await add(user, '追赶')
      await addDaily(bob, '狐狸')
      await addDaily(user, '狐狸')
      const { id } = (await addDaily(user, '松鼠')).body
      expect((await all(user)).filter((t) => t.isDaily)).toMatchObject([
        { id, heading: '松鼠', origin: 'ai' },
      ])
      expect((await all(bob)).some((t) => t.isDaily)).toBe(true)
      expect((await keep(bob, id)).status).toBe(404)
      expect((await keep(user, id)).status).toBe(200)
      await addDaily(user, '狐狸')
      expect((await headings(user)).toSorted()).toEqual(
        ['追赶', '松鼠', '狐狸'].toSorted(),
      )
    })

    test('need no room until they are kept', async () => {
      const user = await createUser()
      fill(user, MAX_SAVED_TEXTS)
      const { status, body } = await addDaily(user, '松鼠')
      expect(status).toBe(200)
      expect((await keep(user, body.id)).status).toBe(409)
      expect((await add(user, '松鼠')).status).toBe(409)
      await user.request('DELETE', `/reader/texts/${(await all(user))[1]!.id}`)
      // saving the same text also keeps it
      expect((await add(user, '松鼠')).body.id).toBe(body.id)
      expect((await all(user)).some((t) => t.isDaily)).toBe(false)
    })
  })
})

describe('words for a text by AI', () => {
  const choose = async (user: TestUser, wishes: object = {}) =>
    (
      await user.request<ReaderDto.Material>('POST', '/reader/material', {
        learning: 3,
        source: 'shaky',
        tagIds: [],
        withNewWords: false,
        isDaily: false,
        ...wishes,
      })
    ).body
  const chosen = async (user: TestUser, wishes?: object) =>
    (await choose(user, wishes)).learning.map(({ word }) => word).toSorted()

  test('are those of this user, and only as many as wanted', async () => {
    const user = await createUser()
    await user.request('PUT', '/reader/known', {
      phraseIds: [ids['追赶']],
      isKnown: true,
    })
    await user.request('POST', '/flashcards', { phraseId: ids['狐狸'] })
    await user.request('POST', '/flashcards', { phraseId: ids['松鼠'] })
    expect(await choose(user)).toMatchObject({
      hasRoom: true,
      knownWords: 1,
      knownCharacters: 2,
      known: ['追赶'],
      hints: [],
    })
    expect(await chosen(user)).toEqual(['松鼠', '狐狸'])
    expect(await chosen(user, { learning: 1 })).toHaveLength(1)
    expect(await chosen(user, { learning: 30 })).toHaveLength(2)
    expect(await chosen(user, { learning: 0 })).toEqual([])
    expect((await choose(user)).learning).toContainEqual({
      word: '狐狸',
      pinyin: 'hu2li5',
      meaning: 'fox',
    })
    expect(await choose(await createUser())).toMatchObject({
      knownWords: 0,
      known: [],
      learning: [],
    })
  })

  test('come from the wanted source, without excluded words', async () => {
    const user = await createUser()
    const card = async (word: string) =>
      (
        await user.request<{ id: number }>('POST', '/flashcards', {
          phraseId: ids[word],
        })
      ).body.id
    const fox = await card('狐狸')
    const squirrel = await card('松鼠')
    const { id: tag } = (
      await user.request<{ id: number }>('POST', '/tags', { name: 'forest' })
    ).body
    await user.request('POST', `/flashcards/${squirrel}/tags`, {
      tagIds: [tag],
    })
    const answer = (reps: number) =>
      user.request('POST', `/flashcards/${fox}/reviews`, {
        ratings: ['hanzi_to_meaning', 'hanzi_to_pinyin'].map((direction) => ({
          direction,
          rating: 'again',
          reps,
        })),
      })
    expect(await chosen(user, { source: 'recent' })).toEqual([])
    // for the text of the day nobody can choose again
    expect(
      await chosen(user, { source: 'recent', isDaily: true }),
    ).toHaveLength(2)
    expect((await answer(0)).status).toBe(200)
    expect(await chosen(user, { source: 'recent' })).toEqual(['狐狸'])
    expect(await chosen(user, { source: 'forgotten' })).toEqual([])
    rawDb.run(
      'UPDATE flashcard_directions SET lapses = 2 WHERE flashcard_id = ?',
      [fox],
    )
    expect(await chosen(user, { source: 'forgotten' })).toEqual(['狐狸'])
    expect(await chosen(user, { source: 'tags', tagIds: [tag] })).toEqual([
      '松鼠',
    ])
    await user.request('PUT', `/flashcards/${fox}/skills`, { skills: [] })
    expect(await chosen(user)).toEqual(['松鼠'])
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
