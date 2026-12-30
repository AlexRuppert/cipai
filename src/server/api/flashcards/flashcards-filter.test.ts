import { createUser, phraseInput, type TestUser } from '@/test/api'
import { rawDb } from '@/server/db/connection'
import { beforeAll, expect, test } from 'bun:test'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import type { TagDto } from '../tags/tags.schema'
import type { FlashcardDto } from './flashcards.schema'

let alice: TestUser
let bob: TestUser
let food: number
let travel: number
let bobTag: number

async function createTag(user: TestUser, name: string) {
  const { body } = await user.request<TagDto.Output.Get>('POST', '/tags', {
    name,
  })
  return body.id
}

/** The Hanzi of the cards on the page, and the total. */
async function list(user: TestUser, query: string, view = '') {
  const { status, body } = await user.request<FlashcardDto.Output.Page>(
    'GET',
    `/flashcards${view}?${query}`,
  )
  expect(status).toBe(200)
  return {
    words: body.items.map(({ phrase }) => phrase.charText).join(''),
    total: body.total,
  }
}

const setDirections = (user: TestUser, charText: string, set: string) =>
  rawDb.run(
    `UPDATE flashcard_directions SET ${set} AND flashcard_id IN (
       SELECT f.id FROM flashcards f JOIN phrases p ON p.id = f.phrase_id
       WHERE f.user_id = ? AND p.char_text = ?)`,
    [user.id, charText],
  )

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  food = await createTag(alice, 'food')
  travel = await createTag(alice, 'travel')
  bobTag = await createTag(bob, 'food')
  const words = [
    {
      phrase: { ...phraseInput('蕨', 'jue2', 'filtertest fern'), hsk: 5 },
      tags: ['food'],
    },
    {
      phrase: {
        ...phraseInput('鲟', 'xun2', 'filtertest sturgeon'),
        source: 'LLM',
      },
      tags: ['food', 'travel'],
    },
    {
      phrase: { ...phraseInput('狍', 'pao2', 'filtertest deer'), hsk: 7 },
      tags: ['travel'],
    },
    {
      phrase: { ...phraseInput('菘', 'song1', 'cabbage'), rank: 8000 },
      tags: [],
    },
  ]
  for (const { phrase, tags: tagNames } of words) {
    const [added] = await PhrasesService.addPhrases([phrase])
    const card = { phraseId: added!.id, tagNames }
    await alice.request('POST', '/flashcards', card)
    if (phrase.charText === '蕨') await bob.request('POST', '/flashcards', card)
  }
  // Read is known, Speak is due in 3 days, Listen in 20
  const day = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString()
  setDirections(
    alice,
    '蕨',
    `reps = 2, state = 'reviewing', stability = 40, stability_fast = 30, difficulty = 5, lapses = 2,
       last_review = '${day(-5)}', due = '${day(5)}'
     WHERE direction LIKE 'hanzi%'`,
  )
  setDirections(
    alice,
    '蕨',
    `due = '${day(3)}' WHERE direction LIKE 'meaning%'`,
  )
  setDirections(
    alice,
    '蕨',
    `due = '${day(20)}' WHERE direction LIKE 'pinyin%'`,
  )
})

test('cards are filtered by tags and other conditions, before paging', async () => {
  expect(await list(alice, '')).toEqual({ words: '菘狍鲟蕨', total: 4 })
  expect(await list(alice, `tagIds=${food}`)).toEqual({
    words: '鲟蕨',
    total: 2,
  })
  expect(await list(alice, `tagIds=${food}&limit=1&offset=1`)).toEqual({
    words: '蕨',
    total: 2,
  })
  const both = `tagIds=${food}&tagIds=${travel}`
  expect((await list(alice, both)).words).toBe('狍鲟蕨')
  expect((await list(alice, `${both}&allTags=true`)).words).toBe('鲟')
  expect((await list(alice, 'untagged=true')).words).toBe('菘')
  expect((await list(alice, 'ai=true')).words).toBe('鲟')
  expect((await list(alice, 'oftenForgotten=true')).words).toBe('蕨')
  expect((await list(alice, 'levels=3')).words).toBe('蕨')
  expect((await list(alice, 'hsk=7')).words).toBe('狍')
  expect((await list(alice, 'hsk=5&hsk=7')).words).toBe('狍蕨')
  // 菘 is not in the syllabus, but its frequency is that of such words
  expect((await list(alice, 'hsk=7&hskEstimated=true')).words).toBe('菘狍')
  expect((await list(alice, 'levels=0&levels=3')).total).toBe(4)
  expect((await list(alice, 'sort=pinyin')).words).toBe('蕨狍菘鲟')
})

test('filters combine with the text search', async () => {
  expect((await list(alice, 'phraseQuery=filtertest')).words).toBe('狍鲟蕨')
  expect(
    (await list(alice, `phraseQuery=filtertest&tagIds=${travel}`)).words,
  ).toBe('狍鲟')
  expect(
    (await list(alice, 'phraseQuery=filtertest&untagged=true')).total,
  ).toBe(0)
})

test('filtered cards still show all of their tags', async () => {
  const { body } = await alice.request<FlashcardDto.Output.Page>(
    'GET',
    `/flashcards?tagIds=${food}&limit=1`,
  )
  expect(body.items[0]?.tags.map(({ name }) => name).toSorted()).toEqual([
    'food',
    'travel',
  ])
})

test('the scheduled view filters too, and a skill counts only when it is due itself', async () => {
  const week = (query: string) =>
    list(alice, `dueInDays=7&${query}`, '/scheduled')
  expect((await week('')).total).toBe(4)
  // what is due first comes first
  expect((await week(`tagIds=${food}`)).words).toBe('鲟蕨')
  expect((await week('skill=Speak')).words).toBe('蕨')
  expect((await week('skill=Listen')).words).toBe('')
  const soon = await list(alice, 'dueInDays=2&skill=Speak', '/scheduled')
  expect(soon.total).toBe(0)
})

test('tags of others find nothing and reveal nothing', async () => {
  for (const view of ['', '/scheduled']) {
    expect((await list(bob, `tagIds=${food}`, view)).total).toBe(0)
    expect((await list(alice, `tagIds=${bobTag}`, view)).total).toBe(0)
    expect((await list(bob, `tagIds=${bobTag}`, view)).words).toBe('蕨')
  }
})

test('unknown choices are refused', async () => {
  for (const query of [
    'levels=9',
    'hsk=8',
    'skill=Sing',
    'sort=random',
    'tagIds=x',
  ]) {
    const { status } = await alice.request('GET', `/flashcards?${query}`)
    expect(status, query).toBe(422)
  }
})

test('a filtered page says how many words are due now', async () => {
  const due = async (path: string) =>
    (await alice.request<FlashcardDto.Output.Page>('GET', path)).body.due
  expect(await due(`/flashcards?tagIds=${food}&limit=1`)).toBe(1)
  expect(await due('/flashcards?skill=Speak')).toBe(0)
  expect(await due(`/flashcards/scheduled?dueInDays=7&tagIds=${food}`)).toBe(1)
})
