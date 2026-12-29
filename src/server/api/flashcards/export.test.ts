import type { ExportedWord } from '@/lib/transfer/anki'
import type { ServerBackup } from '@/lib/transfer/backup'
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
  const text = await alice.request<{ id: number }>('POST', '/reader/texts', {
    content: '骆驼很高。',
  })
  await alice.request('PUT', `/reader/texts/${text.body.id}/explanations`, {
    sentence: '骆驼很高。',
    explanation: { translation: 'Camels are tall.' },
  })
  await alice.request('PUT', `/reader/texts/${text.body.id}/help`, {
    help: { words: [{ word: '骆驼', isKey: true }] },
    explanations: [],
  })
})

describe('words for a file', () => {
  const load = async (user: TestUser, cards: object = {}) =>
    (await user.request<ExportedWord[]>('POST', '/flashcards/export', cards))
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
    const chars = async (cards: object) =>
      (await load(alice, cards)).map((w) => w.charText)
    expect(await chars({ tagIds: [tagId] })).toEqual(['骆驼'])
    expect(await chars({ phraseQuery: 'lizard' })).toEqual(['蜥蜴'])
    expect(await chars({ sort: 'pinyin' })).toEqual(['刺猬', '骆驼', '蜥蜴'])
  })

  test('are never those of another user', async () => {
    expect(await load(bob)).toEqual([])
    expect(await load(bob, { tagIds: [tagId] })).toEqual([])
  })
})

describe('backup', () => {
  const load = async (user: TestUser) =>
    (await user.request<ServerBackup>('GET', '/flashcards/backup')).body

  test('has schedules, answers, tags, notes and known words', async () => {
    const backup = await load(alice)
    expect(backup.tags).toEqual([
      { name: 'desert trip', color: '#112233', emoji: null },
    ])
    expect(backup.texts).toEqual([
      {
        title: null,
        content: '骆驼很高。',
        origin: 'user',
        isDaily: false,
        finishedAt: null,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        help: { words: [{ word: '骆驼', isKey: true }] },
        explanations: [
          {
            sentence: '骆驼很高。',
            explanation: { translation: 'Camels are tall.' },
          },
        ],
      },
    ])
    expect(backup.words).toHaveLength(3)
    // a known word has a card, so it is not listed apart
    expect(backup.knownWords).toEqual([])
    expect(
      backup.words.filter((w) => w.isKnown).map((w) => w.charText),
    ).toEqual(['刺猬'])
    const camel = backup.words.find((w) => w.charText === '骆驼')!
    expect(camel).toMatchObject({ note: 'two humps', tags: ['desert trip'] })
    expect(camel.directions).toHaveLength(5)
    const answered = camel.directions.filter((d) => d.history.length)
    expect(answered).toHaveLength(1)
    expect(answered[0]).toMatchObject({
      direction: 'hanzi_to_meaning',
      schedule: { model: 'FSRS-7', reps: 1 },
      history: [{ rating: 'good' }],
    })
  })

  test('has no account data, no ids and nothing of others', async () => {
    const text = JSON.stringify(await load(alice))
    expect(text).not.toContain(alice.id)
    expect(text).not.toContain(alice.name)
    expect(text).not.toMatch(/"(id|\w+Ids?)":/)
    expect(await load(bob)).toEqual({
      training: [],
      words: [],
      tags: [],
      knownWords: [],
      texts: [],
      skippedWords: [],
      lists: [],
      grammar: [],
      grammarSentences: [],
    })
  })

  /** A new column must be added to the backup, or here on purpose. */
  test('has every column of what the user made', async () => {
    const LEFT_OUT = {
      flashcards: ['id', 'userId', 'phraseId'],
      // only for answers that arrive late
      flashcard_directions: ['id', 'flashcardId', 'revokedAt'],
      // only for undo
      flashcard_review_logs: ['id', 'flashcardDirectionId', 'scheduleBefore'],
      tags: ['id', 'userId'],
      // calculated from the content
      reader_texts: ['id', 'userId', 'pinyin', 'level'],
      reader_text_explanations: ['textId'],
    }
    const RENAMED: Record<string, string> = {
      'flashcards.createdAt': 'addedAt',
      'flashcards.updatedAt': 'noteChangedAt',
    }
    const { words, tags, texts } = await load(alice)
    const word = words.find((w) => w.note)!
    const { schedule, ...direction } = word.directions.find(
      (d) => d.history.length,
    )!
    const saved: Record<keyof typeof LEFT_OUT, object> = {
      flashcards: word,
      flashcard_directions: { ...schedule, ...direction },
      flashcard_review_logs: direction.history[0]!,
      tags: tags[0]!,
      reader_texts: texts[0]!,
      reader_text_explanations: texts[0]!.explanations[0]!,
    }
    for (const [table, leftOut] of Object.entries(LEFT_OUT)) {
      const columns = rawDb
        .query<{ name: string }, []>(`PRAGMA table_info(${table})`)
        .all()
        .map(({ name }) =>
          name.replaceAll(/_(.)/g, (_, letter: string) => letter.toUpperCase()),
        )
        .filter((name) => !leftOut.includes(name))
        .map((name) => RENAMED[`${table}.${name}`] ?? name)
      const names = Object.keys(saved[table as keyof typeof LEFT_OUT])
      expect(columns.filter((name) => !names.includes(name))).toEqual([])
    }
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
