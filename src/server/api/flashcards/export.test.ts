import type { ExportedWord } from '@/lib/transfer/anki'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { rawDb } from '@/server/db/connection'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, describe, expect, test } from 'bun:test'

let alice: TestUser
let bob: TestUser
let tagId: number
const ids: number[] = []

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const { body } = await alice.request<{ id: number; key: string }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        {
          ...phraseInput('骆驼', 'luo4 tuo5', 'camel'),
          example: {
            charText: '骆驼很高。',
            pinyinText: 'luo4 tuo5 hen3 gao1',
            translation: 'Camels are tall.',
          },
        },
        phraseInput('蜥蜴', 'xi1 yi4', 'lizard'),
        phraseInput('刺猬', 'ci4 wei5', 'hedgehog'),
        phraseInput('刺猬', 'ci4 wei4', 'another reading'),
        phraseInput('乌龟', 'wu1 gui1', 'tortoise'),
        phraseInput('我喜欢看骆驼', 'wo3xi3huan5kan4luo4tuo5', 'a sentence'),
      ],
    },
  )
  // in the order of the list above
  for (const start of [
    '骆驼-',
    '蜥蜴-',
    '刺猬-ci4wei5',
    '刺猬-ci4wei4',
    '乌龟-',
    '我喜欢',
  ])
    ids.push(body.find(({ key }) => key.startsWith(start))!.id)
  const tag = await alice.request<{ id: number }>('POST', '/tags', {
    name: 'desert trip',
    color: '#112233',
  })
  tagId = tag.body.id
  const card = await alice.request<{ id: number }>('POST', '/flashcards', {
    phraseId: ids[0],
    tagNames: ['desert trip'],
  })
  await alice.request('PUT', `/flashcards/${card.body.id}/note`, {
    note: 'two humps',
    before: null,
  })
  await alice.request('POST', `/flashcards/${card.body.id}/reviews`, {
    ratings: [{ direction: 'hanzi_to_meaning', rating: 'good', reps: 0 }],
  })
  await alice.request('POST', '/flashcards', { phraseId: ids[1] })
  await alice.request('PUT', '/reader/known', {
    phraseIds: [ids[2]],
    isKnown: true,
  })
  await alice.request('POST', '/reader/texts', { content: '骆驼很高。' })
})

describe('words for a file', () => {
  const load = async (user: TestUser, query = '') =>
    (await user.request<ExportedWord[]>('GET', `/flashcards/export${query}`))
      .body

  test('have everything for a card in Anki', async () => {
    const words = await load(alice)
    expect(words.map((w) => w.charText).toSorted()).toEqual([
      '刺猬',
      '蜥蜴',
      '骆驼',
    ])
    expect(words.find((w) => w.charText === '骆驼')).toEqual({
      charText: '骆驼',
      pinyinText: expect.any(String),
      definitions: ['camel'],
      example: {
        charText: '骆驼很高。',
        pinyinText: expect.any(String),
        translation: 'Camels are tall.',
      },
      note: 'two humps',
      tags: ['desert trip'],
    })
  })

  test('fit the filter, the text and the order', async () => {
    const chars = async (query: string) =>
      (await load(alice, query)).map((w) => w.charText)
    expect(await chars(`?tagIds=${tagId}`)).toEqual(['骆驼'])
    expect(await chars('?phraseQuery=lizard')).toEqual(['蜥蜴'])
    expect(await chars('?sort=pinyin')).toEqual(['刺猬', '骆驼', '蜥蜴'])
  })

  test('are never those of another user', async () => {
    expect(await load(bob)).toEqual([])
    expect(await load(bob, `?tagIds=${tagId}`)).toEqual([])
  })
})

describe('backup', () => {
  type Backup = {
    words: {
      charText: string
      tags: string[]
      note: string | null
      directions: {
        direction: string
        reps: number
        history: { rating: string; reviewedAt: string }[]
      }[]
    }[]
    tags: { name: string; color: string }[]
    knownWords: { charText: string }[]
    texts: { content: string }[]
  }
  const load = async (user: TestUser) =>
    (await user.request<Backup>('GET', '/flashcards/backup')).body

  test('has schedules, answers, tags, notes and known words', async () => {
    const backup = await load(alice)
    expect(backup).toMatchObject({ format: 'cipai-backup', version: 2 })
    expect(backup.tags).toEqual([
      { name: 'desert trip', color: '#112233', emoji: null } as never,
    ])
    expect(backup.knownWords.map((w) => w.charText)).toEqual(['刺猬'])
    expect(backup.texts).toEqual([
      {
        title: null,
        content: '骆驼很高。',
        origin: 'user',
        isDaily: false,
        finishedAt: null,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      } as never,
    ])
    expect(backup.words).toHaveLength(3)
    const camel = backup.words.find((w) => w.charText === '骆驼')!
    expect(camel).toMatchObject({ note: 'two humps', tags: ['desert trip'] })
    expect(camel.directions).toHaveLength(5)
    const answered = camel.directions.filter((d) => d.history.length)
    expect(answered).toHaveLength(1)
    expect(answered[0]).toMatchObject({
      direction: 'hanzi_to_meaning',
      reps: 1,
      history: [{ rating: 'good' }],
    })
  })

  test('has no account data, no ids and nothing of others', async () => {
    const text = JSON.stringify(await load(alice))
    expect(text).not.toContain(alice.id)
    expect(text).not.toContain(alice.name)
    expect(text).not.toMatch(/"(id|\w+Id)":/)
    expect(await load(bob)).toMatchObject({
      words: [],
      tags: [],
      knownWords: [],
      texts: [],
      skippedSuggestions: [],
    })
  })

  test('names every column of a schedule and an answer', async () => {
    const columns = (table: string) =>
      rawDb
        .query<{ name: string }, []>(`PRAGMA table_info(${table})`)
        .all()
        .map(({ name }) =>
          name.replaceAll(/_(.)/g, (_, letter: string) => letter.toUpperCase()),
        )
    const [camel] = (await load(alice)).words.filter((w) => w.note)
    const direction = camel!.directions.find((d) => d.history.length)!
    expect(Object.keys(direction).toSorted()).toEqual(
      [...columns('flashcard_directions'), 'history']
        .filter((name) => !['id', 'flashcardId', 'revokedAt'].includes(name))
        .toSorted(),
    )
    // what undo needs is left out
    expect(Object.keys(direction.history[0]!).toSorted()).toEqual(
      columns('flashcard_review_logs')
        .filter(
          (name) =>
            !['id', 'flashcardDirectionId', 'scheduleBefore'].includes(name),
        )
        .toSorted(),
    )
  })
})

describe('looking up a list', () => {
  const find = (user: TestUser, words: string[]) =>
    user.request<ReaderDto.Found>('POST', '/reader/words', { words })

  test('finds readings, traditional forms and sentences, in order', async () => {
    const both = [ids[2]!, ids[3]!].toSorted((a, b) => a - b)
    const { body } = await find(alice, [
      '没有这个词',
      '刺猬',
      '烏龜',
      '我喜欢看骆驼',
      '刺猬',
    ])
    expect(body.ids.map((found) => found.toSorted((a, b) => a - b))).toEqual([
      [],
      both,
      [ids[4]!],
      [ids[5]!],
      both,
    ])
    expect(body.words).toHaveLength(4)
  })

  test('says what this user has, not what others have', async () => {
    const status = async (user: TestUser) =>
      (await find(user, ['骆驼', '刺猬'])).body.words
        .toSorted((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
        .map(({ level, isKnown }) => [level !== null, isKnown])
    expect(await status(alice)).toEqual([
      [true, false],
      [true, true],
      [false, false],
    ])
    expect(await status(bob)).toEqual([
      [false, false],
      [false, false],
      [false, false],
    ])
  })

  test('refuses nothing, too many and too long words', async () => {
    const status = async (words: string[]) => (await find(bob, words)).status
    expect(await status([])).toBe(422)
    expect(await status(Array(2001).fill('好'))).toBe(422)
    expect(await status(['好'.repeat(51)])).toBe(422)
    expect(await status(Array(2000).fill('骆驼'))).toBe(200)
  })
})
