import { rawDb } from '@/server/db/connection'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import type { FlashcardDto } from './flashcards.schema'

type Page = FlashcardDto.Output.PracticePage

let alice: TestUser
let bob: TestUser

const DIFFICULT = 'oftenForgotten=true&levels=1&levels=2'

async function practice(user: TestUser, query = DIFFICULT) {
  const { status, body } = await user.request<Page>(
    'GET',
    `/flashcards/practice?${query}`,
  )
  expect(status).toBe(200)
  return {
    words: body.items.map(({ phrase }) => phrase.charText),
    similar: body.items.map(({ similar }) => similar.map((s) => s.charText)),
    total: body.total,
  }
}

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const words = [
    { phrase: phraseInput('蚌', 'bang4', 'mussel'), lapses: 3, dueInDays: 5 },
    { phrase: phraseInput('绑', 'bang3', 'to tie'), lapses: 2, dueInDays: 5 },
    { phrase: phraseInput('鳖', 'bie1', 'turtle'), lapses: 1, dueInDays: 5 },
    { phrase: phraseInput('鲸', 'jing1', 'whale'), lapses: 4, dueInDays: -1 },
  ]
  for (const { phrase, lapses, dueInDays } of words) {
    const { body } = await alice.request<{ id: number }[]>(
      'POST',
      '/dictionary/phrases',
      { phrases: [phrase] },
    )
    const card = await alice.request<{ id: number }>('POST', '/flashcards', {
      phraseId: body[0]!.id,
    })
    if (lapses === 3)
      await bob.request('POST', '/flashcards', { phraseId: body[0]!.id })
    rawDb.run(
      `UPDATE flashcard_directions SET reps = 5, state = 'reviewing', stability = 4,
         lapses = ?, due = ? WHERE flashcard_id = ?`,
      [
        lapses,
        new Date(Date.now() + dueInDays * 86_400_000).toISOString(),
        card.body.id,
      ],
    )
  }
})

test('offers what is often forgotten, but not what is due', async () => {
  expect(await practice(alice)).toEqual({
    words: ['蚌', '绑'],
    similar: [['绑'], ['蚌']],
    total: 2,
  })
  expect(await practice(alice, `${DIFFICULT}&offset=1&limit=1`)).toMatchObject({
    words: ['绑'],
    total: 2,
  })
})

test('changes neither the cards nor their history', async () => {
  const stored = () =>
    ['flashcards', 'flashcard_directions', 'flashcard_review_logs'].map(
      (table) => rawDb.query(`SELECT * FROM ${table}`).all(),
    )
  const before = stored()
  const { body } = await alice.request<Page>('GET', '/flashcards/practice')
  const ids = body.items.map(({ id }) => id)
  expect(ids.length).toBeGreaterThan(0)
  await alice.request('POST', '/flashcards/introductions', {
    ids,
    isPractice: true,
  })
  expect(stored()).toEqual(before)
})

test('follows the given order', async () => {
  const seen = (word: string, daysAgo: number) =>
    rawDb.run(
      `UPDATE flashcard_directions SET last_review = ? WHERE flashcard_id IN
         (SELECT f.id FROM flashcards f JOIN phrases p ON p.id = f.phrase_id
           WHERE p.char_text = ? AND f.user_id = ?)`,
      [
        new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
        word,
        alice.id,
      ],
    )
  seen('蚌', 1)
  seen('绑', 9)
  seen('鳖', 5)
  expect((await practice(alice, 'sort=unseen')).words).toEqual([
    '绑',
    '鳖',
    '蚌',
  ])
})

test('words due within three days wait, unless they are often forgotten', async () => {
  const query = (dueInDays: number) =>
    rawDb.run(
      `UPDATE flashcard_directions SET due = ? WHERE flashcard_id IN
         (SELECT f.id FROM flashcards f JOIN phrases p ON p.id = f.phrase_id
           WHERE p.char_text = '蚌' AND f.user_id = ?)`,
      [new Date(Date.now() + dueInDays * 86_400_000).toISOString(), alice.id],
    )
  query(2)
  expect((await practice(alice, '')).words).not.toContain('蚌')
  expect((await practice(alice)).words).toContain('蚌')
  query(5)
})

test('shows only the words of the user', async () => {
  // his card of the same word was never reviewed, so there is nothing to practice
  expect((await practice(bob)).total).toBe(0)
  expect((await practice(bob, '')).total).toBe(0)
  rawDb.run(
    `UPDATE flashcard_directions SET reps = 5, state = 'reviewing', stability = 4,
       lapses = 2, due = ? WHERE flashcard_id IN (SELECT id FROM flashcards WHERE user_id = ?)`,
    [new Date(Date.now() + 86_400_000).toISOString(), bob.id],
  )
  expect(await practice(bob)).toEqual({
    words: ['蚌'],
    similar: [[]],
    total: 1,
  })
})
