import { rawDb } from '@/server/db/connection'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { expect, test } from 'bun:test'
import type { FlashcardDto } from '../flashcards/flashcards.schema'
import type { ProgressDto } from './statistics.schema'

const PATH = '/statistics/progress?timeZone=Asia/Shanghai'
const READ = ['hanzi_to_meaning', 'hanzi_to_pinyin']

const progress = async (user: TestUser) =>
  (await user.request<ProgressDto.Output>('GET', PATH)).body.progress

async function addCard(user: TestUser) {
  const { body } = await user.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('松鼠', 'song1 shu3', 'squirrel')] },
  )
  const phraseId = body[0]!.id
  return (
    await user.request<{ id: number }>('POST', '/flashcards', { phraseId })
  ).body.id
}

test('a milestone comes from the history of the user and goes with undo', async () => {
  const alice = await createUser()
  const bob = await createUser()
  const cardId = await addCard(alice)
  await addCard(bob)
  const { body: card } = await alice.request<FlashcardDto.Output.Get>(
    'POST',
    `/flashcards/${cardId}/reviews`,
    {
      ratings: READ.map((direction) => ({
        direction,
        rating: 'good',
        reps: 0,
      })),
    },
  )
  // as if it had been learned well
  rawDb.run(
    'UPDATE flashcard_directions SET stability = 20 WHERE flashcard_id = ? AND reps > 0',
    [cardId],
  )

  const mine = (await progress(alice))!
  const { lastReview } = card.directions.find(
    ({ direction }) => direction === READ[0],
  )!
  // the same time as in the saved card, by which the session recognizes it
  expect(mine.milestones[0]).toMatchObject({
    kind: 'words',
    best: 1,
    reached: { count: 1, at: lastReview },
  })
  expect(mine.daysLearned).toEqual({ thisWeek: 1, ever: 1 })

  const his = (await progress(bob))!
  expect(his.milestones.every(({ best }) => best === 0)).toBe(true)
  expect(his.daysLearned).toEqual({ thisWeek: 0, ever: 0 })

  await alice.request('POST', `/flashcards/${cardId}/reviews/undo`, {
    answers: READ.map((direction) => ({ direction, reps: 1 })),
  })
  expect((await progress(alice))!.milestones[0]!.reached).toBeNull()
})

test('nothing is sent when encouragement is off', async () => {
  const user = await createUser()
  await user.request('PATCH', '/settings', { weeklyDays: 3 })
  expect(await progress(user)).toMatchObject({ weeklyDays: 3 })
  await user.request('PATCH', '/settings', { encouragement: false })
  expect(await progress(user)).toBeNull()
})

test('the time zone must exist', async () => {
  const user = await createUser()
  const path = '/statistics/progress?timeZone=Mars/Base'
  expect((await user.request('GET', path)).status).toBe(422)
})

test('a session knows when the user last answered anything', async () => {
  const user = await createUser()
  const other = await createUser()
  const lastAnswer = async (of: TestUser) =>
    (
      await of.request<{ lastAnswer: string | null }>(
        'GET',
        '/flashcards/scheduled?dueInDays=0',
      )
    ).body.lastAnswer
  const cardId = await addCard(user)
  await addCard(other)
  expect(await lastAnswer(user)).toBeNull()

  await user.request('POST', `/flashcards/${cardId}/reviews`, {
    ratings: READ.map((direction) => ({ direction, rating: 'good', reps: 0 })),
  })
  const at = '2026-01-02T03:04:05.000Z'
  rawDb.run(
    `UPDATE flashcard_directions SET last_review = ?
     WHERE flashcard_id = ? AND last_review IS NOT NULL`,
    [at, cardId],
  )
  expect(await lastAnswer(user)).toBe(at)
  expect(await lastAnswer(other)).toBeNull()
})
