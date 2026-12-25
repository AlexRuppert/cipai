import { LEVEL_NAMES } from '@/lib/flashcard/knowledge'
import { shiftDay, weekday } from '@/lib/statistics/days'
import { rawDb } from '@/server/db/connection'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import type { StatisticsDto } from './statistics.schema'

type Statistics = StatisticsDto.Output

const DAY_MS = 86_400_000
const READ = ['hanzi_to_meaning', 'hanzi_to_pinyin']

let alice: TestUser
let bob: TestUser
let phraseId: number
let cardId: number

async function statistics(user: TestUser) {
  const { status, body } = await user.request<Statistics>(
    'GET',
    // without summer time, so that days ago are always whole days
    '/statistics?timeZone=Asia/Shanghai',
  )
  expect(status).toBe(200)
  return body
}

const addCard = async (user: TestUser) =>
  (await user.request<{ id: number }>('POST', '/flashcards', { phraseId })).body
    .id

const review = (user: TestUser, id: number, rating: string, reps = 0) =>
  user.request('POST', `/flashcards/${id}/reviews`, {
    ratings: READ.map((direction) => ({ direction, rating, reps })),
  })

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const { body } = await alice.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('刺猬', 'ci4 wei5', 'hedgehog')] },
  )
  phraseId = body[0]!.id
  cardId = await addCard(alice)
})

test('an empty library has no words and no reviews', async () => {
  const empty = await statistics(await createUser())
  expect(empty.levels).toEqual(LEVEL_NAMES.map(() => 0))
  expect(empty.days).toHaveLength(30)
  expect(empty.days.every(({ reviews }) => reviews === 0)).toBe(true)
  expect(empty.growth).toEqual([])
  expect(empty.forgotten).toEqual({ words: [], toPractice: 0 })
  expect(empty.retention).toBe(0.93)
})

test('a review counts at once, and no longer after undo', async () => {
  await review(alice, cardId, 'good')
  const after = await statistics(alice)
  expect(after.days).toHaveLength(30)
  expect(after.days.at(-1)).toMatchObject({ reviews: 1, words: 1 })
  expect(after.levels).toEqual([0, 1, 0, 0, 0])
  expect(after.growth.at(-1)).toMatchObject({ words: 1, known: 0 })
  expect(after.forecast.days).toHaveLength(28)
  expect(after.forecast.days[0]!.day).toBe(after.days.at(-1)!.day)
  // Read in about two days, Speak and Listen in one
  expect(after.forecast.dueNow).toBe(0)
  expect(after.forecast.days.reduce((sum, d) => sum + d.reviews, 0)).toBe(3)

  const undone = await alice.request(
    'POST',
    `/flashcards/${cardId}/reviews/undo`,
    { answers: READ.map((direction) => ({ direction, reps: 1 })) },
  )
  expect(undone.status).toBe(200)
  const before = await statistics(alice)
  expect(before.days.at(-1)).toMatchObject({ reviews: 0, words: 0 })
  expect(before.levels).toEqual([1, 0, 0, 0, 0])
})

test('older reviews, forgotten words and only those of the user', async () => {
  const bobsCard = await addCard(bob)
  await review(bob, bobsCard, 'good')
  // as if it had been learned 40 days ago and was due since
  const at = new Date(Date.now() - 40 * DAY_MS).toISOString()
  const mine = `flashcard_directions WHERE flashcard_id = ${bobsCard} AND reps > 0`
  rawDb.run('UPDATE flashcards SET created_at = ? WHERE id = ?', [at, bobsCard])
  rawDb.run(
    `UPDATE flashcard_review_logs SET reviewed_at = ?
     WHERE flashcard_direction_id IN (SELECT id FROM ${mine})`,
    [at],
  )
  rawDb.run(
    `UPDATE flashcard_directions SET state = 'reviewing', stability = 20, lapses = 1,
       last_review = ?, due = ?, scheduled_days = 10 WHERE id IN (SELECT id FROM ${mine})`,
    [at, new Date(Date.now() - 30 * DAY_MS).toISOString()],
  )
  await review(bob, bobsCard, 'again', 1)

  const his = await statistics(bob)
  const today = his.days.at(-1)!.day
  expect(his.days).toHaveLength(41)
  expect(his.days[0]).toEqual({
    day: shiftDay(today, -40),
    reviews: 1,
    words: 1,
  })
  expect(his.days.reduce((sum, { reviews }) => sum + reviews, 0)).toBe(2)
  expect(his.remembered[0]).toEqual({
    skill: 'Read',
    answers: 2,
    remembered: 0,
  })
  // known from the first review until it was forgotten today
  expect(his.growth).toHaveLength(41)
  expect(his.growth.at(-2)).toMatchObject({ words: 1, known: 1 })
  expect(his.growth.at(-1)).toMatchObject({ words: 1, known: 0 })
  expect(his.forgotten.words).toMatchObject([
    { charText: '刺猬', timesForgotten: 2 },
  ])

  const hers = await statistics(alice)
  expect(hers.days.every(({ reviews }) => reviews === 0)).toBe(true)
  expect(hers.forgotten.words).toEqual([])
  expect(hers.levels).toEqual([1, 0, 0, 0, 0])
})

test('an excluded word keeps its level, and is not new if never reviewed', async () => {
  const user = await createUser()
  const id = await addCard(user)
  const skills = (names: string[]) =>
    user.request('PUT', `/flashcards/${id}/skills`, { skills: names })
  await skills([])
  expect((await statistics(user)).levels).toEqual([0, 0, 0, 0, 0])

  await skills(['Read'])
  await review(user, id, 'good')
  rawDb.run(
    'UPDATE flashcard_directions SET stability = 50 WHERE flashcard_id = ? AND reps > 0',
    [id],
  )
  const before = await statistics(user)
  expect(before.levels).toEqual([0, 0, 0, 1, 0])
  await skills([])
  const after = await statistics(user)
  expect(after.levels).toEqual(before.levels)
  expect(after.growth).toEqual(before.growth)
  expect(after.growth.at(-1)).toMatchObject({ words: 1, known: 1 })
  expect(after.forecast.days.every(({ reviews }) => reviews === 0)).toBe(true)
})

test('the past shows up to 52 weeks, from a Monday on', async () => {
  const user = await createUser()
  const id = await addCard(user)
  await review(user, id, 'good')
  rawDb.run(
    `UPDATE flashcard_review_logs SET reviewed_at = ? WHERE flashcard_direction_id IN
       (SELECT id FROM flashcard_directions WHERE flashcard_id = ?)`,
    [new Date(Date.now() - 800 * DAY_MS).toISOString(), id],
  )
  const { days } = await statistics(user)
  const today = days.at(-1)!.day
  expect(weekday(days[0]!.day)).toBe(0)
  expect(days).toHaveLength(51 * 7 + weekday(today) + 1)
})

test('refuse a missing or unknown time zone', async () => {
  for (const query of ['', '?timeZone=', '?timeZone=Mars/Base']) {
    const { status } = await alice.request('GET', `/statistics${query}`)
    expect(status).toBe(422)
  }
})
