import { MAX_SAVED_TEXTS } from '@/lib/reader/saved-text'
import {
  readBackup,
  type BackupDirection,
  type BackupLists,
  type BackupWord,
  type ServerBackup,
} from '@/lib/transfer/backup'
import { rawDb } from '@/server/db/connection'
import {
  createUser,
  phraseInput,
  segmentInput,
  type TestUser,
} from '@/test/api'
import { beforeAll, describe, expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import type { FlashcardDto } from './flashcards.schema'

const NOTHING = {
  added: 0,
  updated: 0,
  texts: 0,
  noRoom: 0,
  lists: 0,
  fullLists: 0,
  sentences: 0,
  noRoomSentences: 0,
  damaged: 0,
}

const save = async (user: TestUser) =>
  (await user.request<ServerBackup>('GET', '/flashcards/backup')).body
async function load(user: TestUser, part: Partial<BackupLists>) {
  const { status, body } = await user.request<typeof NOTHING>(
    'POST',
    '/flashcards/backup',
    part,
  )
  expect(status).toBe(200)
  return body
}

/** Without what depends on the order of loading. */
const sorted = (backup: ServerBackup) => ({
  ...backup,
  words: backup.words.toSorted((a, b) => a.charText.localeCompare(b.charText)),
})

let alice: TestUser
let backup: ServerBackup

const cardOf = async (user: TestUser, charText: string) => {
  const { body } = await user.request<FlashcardDto.Output.Page>(
    'GET',
    `/flashcards?phraseQuery=${encodeURIComponent(charText)}`,
  )
  return body.items[0]!
}
const answer = async (user: TestUser, charText: string, rating: string) => {
  const card = await cardOf(user, charText)
  const { reps } = card.directions.find(
    (d) => d.direction === 'hanzi_to_meaning',
  )!
  const { status } = await user.request(
    'POST',
    `/flashcards/${card.id}/reviews`,
    { ratings: [{ direction: 'hanzi_to_meaning', rating, reps }] },
  )
  expect(status).toBe(200)
}
const wordOf = ({ words }: ServerBackup, charText: string) =>
  words.find((word) => word.charText === charText)!
const readingOf = (word: BackupWord): BackupDirection =>
  word.directions.find((d) => d.direction === 'hanzi_to_meaning')!

beforeAll(async () => {
  alice = await createUser()
  const { body: phrases } = await alice.request<{ id: number; key: string }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        phraseInput('水獭', 'shui3 ta3', 'otter'),
        phraseInput('河狸', 'he2 li2', 'beaver'),
        phraseInput('鼹鼠', 'yan3 shu3', 'mole'),
        phraseInput('貂', 'diao1', 'marten'),
      ],
    },
  )
  const idOf = (char: string) =>
    phrases.find(({ key }) => key.startsWith(char))!.id
  await alice.request('POST', '/tags', {
    name: 'river',
    color: '#0000ff',
    emoji: '🏞️',
  })
  await alice.request('POST', '/word-lists', {
    name: 'Zoo',
    words: [
      { charText: '水獭', pinyinText: 'shui3ta3' },
      { charText: '不在词典', section: 'Pond' },
    ],
  })
  const card = await alice.request<{ id: number }>('POST', '/flashcards', {
    phraseId: idOf('水獭'),
    tagNames: ['river'],
    skills: ['Read'],
  })
  await alice.request('PUT', `/flashcards/${card.body.id}/note`, {
    note: 'swims',
    before: null,
  })
  await alice.request('POST', '/flashcards', { phraseId: idOf('河狸') })
  await alice.request('PUT', '/reader/known', {
    phraseIds: [idOf('鼹鼠')],
    isKnown: true,
  })
  for (const rating of ['good', 'again', 'easy', 'good'])
    await answer(alice, '水獭', rating)
  const text = await alice.request<{ id: number }>('POST', '/reader/texts', {
    content: '水獭在河里。',
    title: 'River',
  })
  await alice.request('PUT', `/reader/texts/${text.body.id}/explanations`, {
    sentence: '水獭在河里。',
    explanation: { translation: 'The otter is in the river.' },
  })
  await alice.request('PUT', `/reader/texts/${text.body.id}/help`, {
    help: { words: [{ word: '水獭', here: 'the otter' }] },
    explanations: [],
  })
  rawDb.run('INSERT INTO skipped_phrases VALUES (?, ?, ?)', [
    alice.id,
    idOf('貂'),
    '2999-01-01T00:00:00.000Z',
  ])
  await alice.request('PUT', '/training', {
    items: [
      {
        training: 'characters',
        item: '獭',
        answers: [true, false],
        isSoon: true,
        isLeftOut: false,
      },
    ],
  })
  backup = await save(alice)
})

describe('a backup', () => {
  test('comes back complete in another account, and only once', async () => {
    const user = await createUser()
    expect(await load(user, backup)).toEqual({
      ...NOTHING,
      added: 3,
      texts: 1,
      lists: 1,
    })
    expect(sorted(await save(user))).toEqual(sorted(backup))
    expect(await load(user, backup)).toEqual(NOTHING)
    expect(sorted(await save(user))).toEqual(sorted(backup))
  })

  test('changes nothing in the account it is from, nor for others', async () => {
    const other = await createUser()
    expect(await load(alice, backup)).toEqual(NOTHING)
    expect(await save(alice)).toEqual(backup)
    expect((await save(other)).words).toEqual([])
  })

  test('can be continued with a review, which can be undone', async () => {
    const user = await createUser()
    await load(user, backup)
    await answer(user, '水獭', 'good')
    const card = await cardOf(user, '水獭')
    const undo = async (reps: number) =>
      (
        await user.request('POST', `/flashcards/${card.id}/reviews/undo`, {
          answers: [{ direction: 'hanzi_to_meaning', reps }],
        })
      ).status
    expect(await undo(5)).toBe(200)
    // those of the backup cannot
    expect(await undo(4)).toBe(409)
  })

  test.each(
    readdirSync(join(import.meta.dir, '../../../lib/transfer/samples')),
  )('of an earlier version can be loaded: %s', async (name) => {
    const path = join(import.meta.dir, '../../../lib/transfer/samples', name)
    const read = await readBackup(await Bun.file(path).bytes())
    if (typeof read === 'string') throw new Error(read)
    const user = await createUser()
    // the known word is in no dictionary here
    expect(await load(user, read.lists)).toEqual({
      ...NOTHING,
      added: 2,
      texts: 1,
      damaged: 1,
    })
    const saved = await save(user)
    expect(wordOf(saved, '犰狳')).toMatchObject({
      note: 'rolls up',
      tags: ['desert trip'],
      isKnown: true,
    })
    expect(readingOf(wordOf(saved, '犰狳'))).toMatchObject({
      schedule: { reps: 1, stability: 2.3 },
      history: [{ rating: 'good' }],
    })
    expect(saved.skippedWords).toHaveLength(1)
    // the training is in backups since version 4
    expect(saved.training).toHaveLength(name < 'version-4' ? 0 : 4)
  })

  test('adds only training that the account does not know', async () => {
    const user = await createUser()
    const about = (item: string, isRight: boolean) => ({
      training: 'characters' as const,
      item,
      answers: [isRight],
      isSoon: false,
      isLeftOut: false,
    })
    await user.request('PUT', '/training', { items: [about('河', false)] })
    const result = await load(user, {
      training: [
        about('河', true),
        about('狸', true),
        { ...about('5-5', true), training: 'hear' },
        null,
      ],
    })
    expect(result).toEqual({ ...NOTHING, damaged: 2 })
    expect((await save(user)).training).toEqual([
      about('河', false),
      about('狸', true),
    ])
  })
})

describe('words that are in both', () => {
  const withReading = (change: Partial<BackupDirection>) => {
    const word = wordOf(backup, '水獭')
    return {
      ...word,
      directions: [{ ...readingOf(word), ...change }],
    }
  }

  test('keep the later answers of the app', async () => {
    const user = await createUser()
    await load(user, backup)
    await answer(user, '水獭', 'good')
    const before = await save(user)
    expect(await load(user, backup)).toEqual(NOTHING)
    expect(await save(user)).toEqual(before)
  })

  test('get the later answers of the file, but keep their skills', async () => {
    const user = await createUser()
    await load(user, { words: [withReading({ history: [] })] })
    const card = await cardOf(user, '水獭')
    await user.request('PUT', `/flashcards/${card.id}/skills`, { skills: [] })
    await user.request('POST', `/flashcards/${card.id}/reset`)
    expect(await load(user, backup)).toMatchObject({ added: 2, updated: 1 })
    const reading = readingOf(wordOf(await save(user), '水獭'))
    expect(reading).toEqual({
      ...readingOf(wordOf(backup, '水獭')),
      isActive: false,
    })
  })

  test('keep their note and get missing tags', async () => {
    const user = await createUser()
    const word = wordOf(backup, '水獭')
    await load(user, { words: [{ ...word, note: 'mine', tags: ['own'] }] })
    expect(await load(user, backup)).toMatchObject({ updated: 1 })
    const saved = wordOf(await save(user), '水獭')
    expect(saved.note).toBe('mine')
    expect(saved.tags.toSorted()).toEqual(['own', 'river'])
  })

  test('get a note if they have none', async () => {
    const user = await createUser()
    const word = wordOf(backup, '水獭')
    await load(user, { words: [{ ...word, note: null }] })
    expect(await load(user, { words: [word] })).toMatchObject({ updated: 1 })
    expect(wordOf(await save(user), '水獭').note).toBe('swims')
  })

  test('are not known again after they were forgotten', async () => {
    const user = await createUser()
    await load(user, backup)
    await answer(user, '鼹鼠', 'again')
    const { charText, pinyinText } = wordOf(backup, '鼹鼠')
    expect(
      await load(user, {
        ...backup,
        knownWords: [{ charText, pinyinText }],
      }),
    ).toEqual(NOTHING)
    expect(wordOf(await save(user), '鼹鼠').isKnown).toBe(false)
  })
})

test('a tag of the app keeps its look', async () => {
  const user = await createUser()
  await user.request('POST', '/tags', { name: 'river', color: '#ff0000' })
  await load(user, backup)
  expect((await save(user)).tags).toEqual([
    { name: 'river', color: '#ff0000', emoji: null },
  ])
})

describe('schedules that cannot be used', () => {
  test.each([
    ['are missing', undefined],
    ['are of another model', { due: '2026-12-01T00:00:00.000Z', model: 'X' }],
    ['are damaged', { model: 'FSRS-7', stability: -1 }],
  ])('and %s are calculated from the answers', async (_, schedule) => {
    const user = await createUser()
    const word = wordOf(backup, '水獭')
    const reading = readingOf(word)
    // nor does the history need more than this
    const history = reading.history.map(({ rating, reviewedAt }) => ({
      rating,
      reviewedAt,
    }))
    const directions = [{ ...reading, schedule, history }]
    await load(user, { words: [{ ...word, directions }] })
    const saved = readingOf(wordOf(await save(user), '水獭'))
    expect(saved).toEqual(reading)
  })
})

describe('entries that the dictionary lacks', () => {
  test('come back with their parts', async () => {
    const user = await createUser()
    const { body } = await user.request<{ id: number; key: string }[]>(
      'POST',
      '/dictionary/phrases',
      {
        phrases: [
          {
            ...phraseInput('麝挖洞', 'she4 wa1 dong4', 'the musk deer digs'),
            source: 'LLM',
            segments: [
              segmentInput('麝', 'she4', 'musk deer', 0),
              segmentInput('挖洞', 'wa1 dong4', 'to dig', 1, 'verb'),
            ],
          },
        ],
      },
    )
    const ids = body.map(({ id }) => id)
    await user.request('POST', '/flashcards', {
      phraseId: body.find(({ key }) => key.startsWith('麝挖洞'))!.id,
    })
    const saved = await save(user)
    expect(saved.words[0]!.segments).toMatchObject([
      { charText: '麝', pos: 'noun' },
      { charText: '挖洞', pos: 'verb' },
    ])
    // also deletes the card
    rawDb.run(`DELETE FROM phrases WHERE id IN (${ids.join()})`)
    expect((await save(user)).words).toEqual([])
    expect(await load(user, saved)).toMatchObject({ added: 1, damaged: 0 })
    expect(await save(user)).toEqual(saved)
  })
})

test('words of an old file get the reading that the dictionary has by now', async () => {
  const user = await createUser()
  const name = (word: string) => {
    const [charText = '', pinyinText = ''] = word.split(' ')
    return { charText, pinyinText }
  }
  const nameOf = (word: { charText: string; pinyinText: string }) =>
    `${word.charText} ${word.pinyinText}`
  const word = (text: string, source: string): BackupWord => ({
    ...name(text),
    definitions: ['x'],
    measureWord: null,
    source,
    note: null,
    noteChangedAt: new Date(),
    addedAt: new Date(),
    tags: [],
    isKnown: false,
    directions: [],
  })
  await PhrasesService.addPhrases(
    ['獭兔 ta3tu4', '獭祭 ta3ji4', '獭皮 ta3pi2'].map((text) => ({
      ...name(text),
      definitions: ['x'],
      rank: 50,
    })),
  )
  expect(
    await load(user, {
      words: [
        word('獭兔 ta4tu4', 'CC-CEDICT'),
        // AI wrote it because the dictionary has another word
        word('獭皮 ta4pi2', 'LLM'),
        // a word that the dictionary no longer has
        word('獭毛 ta3mao2', 'CC-CEDICT'),
      ],
      knownWords: [name('獭祭 ta3ji5')],
      skippedWords: [{ ...name('獭皮 ta3pi5'), until: new Date('2999-01-01') }],
      lists: [
        {
          name: 'Otters',
          words: [name('獭兔 ta4tu4'), name('獭皮')],
          sections: [{ name: 'Part', words: [name('獭皮 ta4pi2')] }],
        },
      ],
    }),
  ).toEqual({ ...NOTHING, added: 3, lists: 1 })
  const saved = await save(user)
  expect(saved.words.map(nameOf)).toEqual([
    '獭兔 ta3tu4',
    '獭皮 ta4pi2',
    '獭毛 ta3mao2',
  ])
  expect(saved.knownWords.map(nameOf)).toEqual(['獭祭 ta3ji4'])
  expect(saved.skippedWords.map(nameOf)).toEqual(['獭皮 ta3pi2'])
  const [list] = saved.lists
  expect(list!.words.map(nameOf)).toEqual(['獭兔 ta3tu4', '獭皮 '])
  expect(list!.sections[0]!.words.map(nameOf)).toEqual(['獭皮 ta4pi2'])
})

describe('texts', () => {
  const text = (content: string, more = {}) => ({ content, ...more })

  test('get missing explanations, only of their sentences', async () => {
    const user = await createUser()
    await user.request('POST', '/reader/texts', { content: '水獭在河里。' })
    const explained = (sentence: string) => ({
      sentence,
      explanation: { translation: 'x' },
    })
    const explanations = [explained('水獭在河里。'), explained('没有。')]
    expect(
      await load(user, { texts: [text('水獭在河里。', { explanations })] }),
    ).toEqual(NOTHING)
    expect((await save(user)).texts).toMatchObject([
      { title: null, explanations: [{ sentence: '水獭在河里。' }] },
    ])
  })

  test('get missing help, but keep their own', async () => {
    const user = await createUser()
    await user.request('POST', '/reader/texts', { content: '水獭在河里。' })
    const helpOf = (here: string) => ({ words: [{ word: '水獭', here }] })
    for (const help of [{ words: 3 }, helpOf('first'), helpOf('second')])
      await load(user, { texts: [text('水獭在河里。', { help })] })
    expect((await save(user)).texts).toMatchObject([{ help: helpOf('first') }])
  })

  test('do not replace the text of the day', async () => {
    const user = await createUser()
    const daily = { isDaily: true }
    await user.request('POST', '/reader/texts', text('今天。', daily))
    expect(await load(user, { texts: [text('昨天。', daily)] })).toEqual(
      NOTHING,
    )
    expect((await save(user)).texts).toMatchObject([{ content: '今天。' }])
  })

  test('that do not fit are reported', async () => {
    const user = await createUser()
    const texts = Array.from({ length: MAX_SAVED_TEXTS + 2 }, (_, index) =>
      text(`${index}`),
    )
    expect(await load(user, { texts })).toEqual({
      ...NOTHING,
      texts: MAX_SAVED_TEXTS,
      noRoom: 2,
    })
  })
})

describe('incomplete and damaged items', () => {
  test('are loaded as far as possible', async () => {
    const user = await createUser()
    const name = { charText: '水獭', pinyinText: 'shui3ta3' }
    const reading = {
      direction: 'hanzi_to_meaning',
      history: [
        null,
        { rating: 'perfect', reviewedAt: '2026-12-02T10:00:00.000Z' },
        { rating: 'good', reviewedAt: 'yesterday' },
        { rating: 'good', reviewedAt: '2026-12-02T10:00:00.000Z' },
      ],
    }
    expect(
      await load(user, {
        words: [
          null,
          'word',
          { charText: '水獭' },
          { charText: '无此词', pinyinText: 'wu2ci3ci2' },
          {
            ...name,
            tags: ['ok', 7, ' '],
            note: 5,
            addedAt: 'x',
            somethingNew: { a: 1 },
            directions: [reading, { direction: 'sideways' }, 1],
          },
          { charText: '河狸', pinyinText: 'he2li2' },
        ],
        tags: [{ name: 'colorless', color: 'red' }, { color: '#000000' }],
        texts: [{ content: '好' }, { title: 'empty' }],
        knownWords: [{}],
        skippedWords: [{ ...name, until: null }],
      }),
    ).toEqual({ ...NOTHING, added: 2, texts: 1, damaged: 8 })
    const saved = await save(user)
    expect(readingOf(wordOf(saved, '水獭'))).toMatchObject({
      schedule: { reps: 1 },
      history: [{ rating: 'good', state: 'new' }],
    })
    for (const word of saved.words) expect(word.directions).toHaveLength(5)
    expect(saved.tags.map(({ name }) => name).toSorted()).toEqual([
      'colorless',
      'ok',
    ])
  })

  test('that are no lists are refused', async () => {
    const { status } = await alice.request('POST', '/flashcards/backup', {
      words: 'all',
    })
    expect(status).toBe(422)
  })
})

describe('word lists', () => {
  const zoo = (...words: string[]) => ({
    name: 'Zoo',
    words: words.map((charText) => ({ charText, pinyinText: '' })),
    sections: [] as { name: string; words: object[] }[],
  })

  test('get what is missing and lose nothing', async () => {
    const user = await createUser()
    expect(await load(user, { lists: [zoo('虎', '豹')] })).toEqual({
      ...NOTHING,
      lists: 1,
    })
    const other = {
      ...zoo('豹', '狮'),
      sections: [
        { name: 'Pond', words: [{ charText: '鸭', pinyinText: 'ya1' }] },
        { name: 'Empty', words: [] },
      ],
    }
    expect(await load(user, { lists: [other] })).toEqual(NOTHING)
    expect((await save(user)).lists).toEqual([
      { ...zoo('虎', '豹', '狮'), sections: other.sections },
    ] as ServerBackup['lists'])
  })

  test('are loaded as far as possible if they are damaged', async () => {
    const user = await createUser()
    const lists = [
      { words: [] },
      {
        name: 'Odd',
        words: [5, { charText: '虎' }],
        sections: [{ words: [{ charText: '豹' }] }, 7],
      },
    ]
    expect(await load(user, { lists })).toEqual({
      ...NOTHING,
      lists: 1,
      damaged: 1,
    })
    expect((await save(user)).lists).toEqual([
      { ...zoo('虎', '豹'), name: 'Odd' },
    ] as ServerBackup['lists'])
  })
})
