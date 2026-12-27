import { createHskList } from '@/lib/word-lists/hsk-lists'
import { MAX_LISTS } from '@/lib/word-lists/word-lists'
import { findOrphans } from '@/server/db/orphans'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, describe, expect, test } from 'bun:test'
import type { FlashcardDto } from '../flashcards/flashcards.schema'
import type { WordListDto } from './word-lists.schema'

type List = WordListDto.Output.List
type Word = WordListDto.Output.Word

let alice: TestUser
let bob: TestUser

const all = async (user: TestUser) =>
  (await user.request<List[]>('GET', '/word-lists')).body
const create = async (user: TestUser, body: object) => {
  const response = await user.request<{ id: number }>(
    'POST',
    '/word-lists',
    body,
  )
  return { status: response.status, id: response.body.id }
}
const wordsOf = async (user: TestUser, id: number) =>
  (await user.request<Word[]>('GET', `/word-lists/${id}/words`)).body
const texts = (words: Word[]) =>
  words.map(({ charText, pinyinText }) => `${charText}${pinyinText}`)
const cards = async (user: TestUser, query = '') =>
  (await user.request<FlashcardDto.Output.Page>('GET', `/flashcards${query}`))
    .body.items

async function addPhrases(user: TestUser, ...phrases: [string, string][]) {
  const { body } = await user.request<{ id: number; key: string }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: phrases.map(([hanzi, pinyin]) =>
        phraseInput(hanzi, pinyin, 'x'),
      ),
    },
  )
  return phrases.map(
    ([hanzi, pinyin]) =>
      body.find(({ key }) => key === `${hanzi}-${pinyin}`)!.id,
  )
}

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
})

describe('lists', () => {
  test('have sections, but these have none', async () => {
    const user = await createUser()
    const book = await create(user, { name: ' Book ' })
    const lesson = await create(user, { name: 'Lesson 1', parentId: book.id })
    expect(await all(user)).toEqual([
      {
        id: book.id,
        name: 'Book',
        parentId: null,
        position: 0,
        words: 0,
        inLibrary: 0,
      },
      {
        id: lesson.id,
        name: 'Lesson 1',
        parentId: book.id,
        position: 0,
        words: 0,
        inLibrary: 0,
      },
    ])
    const deeper = { name: 'Part', parentId: lesson.id }
    expect((await create(user, deeper)).status).toBe(422)
    const words = [{ charText: '猫', section: 'Part' }]
    expect(
      (await user.request('POST', `/word-lists/${lesson.id}/words`, { words }))
        .status,
    ).toBe(422)

    // nor by moving a list with sections, or a list into itself
    const other = await create(user, { name: 'Other' })
    const move = (id: number, parentId: number | null) =>
      user.request('PUT', `/word-lists/${id}`, { parentId })
    expect((await move(book.id, other.id)).status).toBe(422)
    expect((await move(other.id, other.id)).status).toBe(422)
    expect((await move(other.id, lesson.id)).status).toBe(422)
    expect((await move(other.id, book.id)).status).toBe(200)
    expect((await move(other.id, null)).status).toBe(200)
  })

  test('have a name of their own, on each level', async () => {
    const user = await createUser()
    const a = await create(user, { name: 'A' })
    const b = await create(user, { name: 'B' })
    expect((await create(user, { name: 'A' })).status).toBe(409)
    expect(
      (await user.request('PUT', `/word-lists/${b.id}`, { name: 'A' })).status,
    ).toBe(409)
    expect(
      (await user.request('PUT', `/word-lists/${b.id}`, { name: 'B' })).status,
    ).toBe(200)
    for (const parentId of [a.id, b.id])
      expect((await create(user, { name: 'A', parentId })).status).toBe(200)
    expect((await create(user, { name: 'A', parentId: a.id })).status).toBe(409)
    expect((await create(user, { name: ' ' })).status).toBe(422)
  })

  test('take their sections and words with them, but no cards', async () => {
    const user = await createUser()
    const [phraseId] = await addPhrases(user, ['狐狸', 'hu2li2'])
    await user.request('POST', '/flashcards', { phraseId })
    const { id } = await create(user, {
      name: 'Animals',
      words: [{ charText: '狐狸' }, { charText: '狐狸', section: 'Forest' }],
    })
    expect((await cards(user))[0]!.lists.map((list) => list.name)).toEqual([
      'Animals',
      'Forest',
    ])
    expect(await all(user)).toHaveLength(2)
    expect((await user.request('DELETE', `/word-lists/${id}`)).status).toBe(200)
    expect(await all(user)).toEqual([])
    expect((await cards(user))[0]!.lists).toEqual([])
    expect(findOrphans()).toEqual([])
  })

  test('are limited in number', async () => {
    const user = await createUser()
    const words = Array.from({ length: MAX_LISTS - 1 }, (_, index) => ({
      charText: '猫',
      section: `${index}`,
    }))
    const { id } = await create(user, { name: 'Many', words })
    expect((await create(user, { name: 'More' })).status).toBe(409)
    const more = { words: [{ charText: '狗', section: 'new' }] }
    const path = `/word-lists/${id}/words`
    expect((await user.request('POST', path, more)).status).toBe(409)
    more.words[0]!.section = '0'
    expect((await user.request('POST', path, more)).status).toBe(200)
  })

  test('of others cannot be seen, changed or used', async () => {
    const { id } = await create(alice, {
      name: 'Mine',
      words: [{ charText: '猫' }],
    })
    const [word] = await wordsOf(alice, id)
    const own = await create(bob, { name: 'Bob' })
    expect(await all(bob)).toHaveLength(1)
    expect((await create(bob, { name: 'x', parentId: id })).status).toBe(404)
    expect(
      (await bob.request('PUT', `/word-lists/${own.id}`, { parentId: id }))
        .status,
    ).toBe(404)
    // through the own list
    const path = `/word-lists/${own.id}/words`
    await bob.request('DELETE', path, { wordIds: [word!.id] })
    expect(
      (
        await bob.request('PUT', `${path}/reading`, {
          wordId: word!.id,
          charText: '狗',
          pinyinText: 'gou3',
        })
      ).status,
    ).toBe(404)
    expect(await wordsOf(alice, id)).toEqual([word!])
    const of = `/word-lists/of?charText=${encodeURIComponent('猫')}&pinyinText=mao1`
    expect((await bob.request('GET', of)).body).toEqual([])
    expect((await alice.request('GET', of)).body).toEqual([
      { listId: id, wordId: word!.id },
    ])
  })
})

describe('words', () => {
  test('are added once, in their order, also if the dictionary lacks them', async () => {
    const { id } = await create(alice, {
      name: 'Order',
      words: [
        { charText: '不存在的词' },
        { charText: '行', pinyinText: 'háng' },
        { charText: '行', pinyinText: 'xing2' },
        { charText: '行' },
        { charText: '了' },
        { charText: '了', pinyinText: 'liao3' },
      ],
    })
    const expected = ['不存在的词', '行hang2', '行xing2', '了liao3']
    expect(texts(await wordsOf(alice, id))).toEqual(expected)
    const again = {
      words: [{ charText: '行' }, { charText: '了' }, { charText: '走' }],
    }
    await alice.request('POST', `/word-lists/${id}/words`, again)
    await alice.request('POST', `/word-lists/${id}/words`, {
      words: [{ charText: '走', pinyinText: 'zou3' }],
    })
    expect(texts(await wordsOf(alice, id))).toEqual([...expected, '走zou3'])
  })

  test('can get their reading later, and be removed', async () => {
    const { id } = await create(alice, {
      name: 'Readings',
      words: [{ charText: '行' }, { charText: '銀行', section: 'Money' }],
    })
    const [word, bank] = await wordsOf(alice, id)
    const path = `/word-lists/${id}/words`
    const read = (wordId: number, charText: string, pinyinText: string) =>
      alice.request('PUT', `${path}/reading`, { wordId, charText, pinyinText })
    expect((await read(word!.id, '行', 'hang2')).status).toBe(200)
    // of a section too, and in simplified characters
    expect((await read(bank!.id, '银行', 'yin2hang2')).status).toBe(200)
    expect(texts(await wordsOf(alice, id))).toEqual([
      '行hang2',
      '银行yin2hang2',
    ])

    await alice.request('POST', path, {
      words: [{ charText: '行', pinyinText: 'xing2' }],
    })
    const other = (await wordsOf(alice, id)).find(
      (w) => w.pinyinText === 'xing2',
    )
    // the list has it already
    expect((await read(other!.id, '行', 'hang2')).status).toBe(200)
    expect(texts(await wordsOf(alice, id))).toEqual([
      '行hang2',
      '银行yin2hang2',
    ])
    await alice.request('DELETE', path, { wordIds: [word!.id, bank!.id] })
    expect(await wordsOf(alice, id)).toEqual([])
  })
})

test('the library can be limited to lists, with their sections', async () => {
  const user = await createUser()
  const ids = await addPhrases(
    user,
    ['狍', 'pao2'],
    ['行', 'hang2'],
    ['行', 'xing2'],
    ['貘', 'mo4'],
  )
  for (const phraseId of ids)
    await user.request('POST', '/flashcards', { phraseId })
  const book = await create(user, {
    name: 'Book',
    words: [
      { charText: '狍' },
      { charText: '行', pinyinText: 'hang2', section: 'One' },
      { charText: '没有', section: 'One' },
    ],
  })
  const open = await create(user, { name: 'Open', words: [{ charText: '行' }] })
  const lists = await all(user)
  const section = lists.find(({ name }) => name === 'One')!
  expect(section).toMatchObject({ words: 2, inLibrary: 1 })

  const found = async (query: string) =>
    (await cards(user, `?sort=pinyin&${query}`)).map(
      ({ phrase }) => phrase.pinyinText,
    )
  expect(await found(`listIds=${book.id}`)).toEqual(['hang2', 'pao2'])
  expect(await found(`listIds=${section.id}`)).toEqual(['hang2'])
  // any reading while the list does not say which
  expect(await found(`listIds=${open.id}`)).toEqual(['hang2', 'xing2'])
  expect(await found(`listIds=${open.id}&listIds=${book.id}`)).toEqual([
    'hang2',
    'pao2',
    'xing2',
  ])
  // a session uses the same filter
  const due = await user.request<FlashcardDto.Output.Page>(
    'GET',
    `/flashcards/scheduled?dueInDays=0&listIds=${section.id}`,
  )
  expect(due.body.items.map(({ lists }) => lists)).toEqual([
    [
      { id: section.id, name: 'One', parentId: book.id, parentName: 'Book' },
      { id: open.id, name: 'Open', parentId: null, parentName: null },
    ],
  ])
  // another user does not find anything with the ids
  expect(await cards(alice, `?listIds=${book.id}`)).toEqual([])
})

test('many words move to another list or section, without doubles', async () => {
  const user = await createUser()
  const book = await create(user, {
    name: 'Book',
    words: [
      { charText: '猫', pinyinText: 'mao1' },
      { charText: '狗', section: 'One' },
      { charText: '鸟', section: 'One' },
    ],
  })
  const other = await create(user, {
    name: 'Animals',
    words: [{ charText: '狗', pinyinText: 'gou3' }],
  })
  const [cat, dog, bird] = await wordsOf(user, book.id)
  const move = (asker: TestUser, to: number) =>
    asker.request('PUT', `/word-lists/${book.id}/words/move`, {
      wordIds: [cat!.id, dog!.id],
      to,
    })
  expect((await move(bob, other.id)).status).toBe(404)
  const foreign = await create(bob, { name: 'Of Bob' })
  expect((await move(user, foreign.id)).status).toBe(404)
  expect(await wordsOf(user, book.id)).toHaveLength(3)

  expect((await move(user, other.id)).status).toBe(200)
  expect(texts(await wordsOf(user, other.id))).toEqual(['狗gou3', '猫mao1'])
  expect(await wordsOf(user, book.id)).toEqual([bird!])
  expect(findOrphans()).toEqual([])
})

test('a ready-made list is a list of the user alone, with its parts in order', async () => {
  const user = await createUser()
  const list = await createHskList(4)
  const { status, id } = await create(user, list)
  expect(status).toBe(200)
  const parts = (await all(user))
    .filter(({ parentId }) => parentId === id)
    .toSorted((a, b) => a.position - b.position)
  expect(parts.map(({ name }) => name)).toEqual(
    parts.map((_, index) => `Part ${index + 1}`),
  )
  const words = await wordsOf(user, id)
  expect(words).toHaveLength(list.words!.length)
  const first = words.filter(({ listId }) => listId === parts[0].id)
  expect(texts(first)).toEqual(
    list
      .words!.slice(0, 25)
      .map((word) => `${word.charText}${word.pinyinText}`),
  )
  expect((await all(bob)).some((list) => list.id === id)).toBe(false)
})
