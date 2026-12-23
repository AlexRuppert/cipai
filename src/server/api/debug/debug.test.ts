import { createUser, phraseInput, type TestUser } from '@/test/api'
import { afterEach, beforeEach, expect, test } from 'bun:test'

type Schedule = { dueNow: number; nextDueInDays: number | null }

let tester: TestUser
beforeEach(async () => {
  process.env.DEBUG_TOOLS = '1'
  tester = await createUser()
  const { body } = await tester.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('试', 'shi4', 'to try')] },
  )
  const card = await tester.request<{ id: number }>('POST', '/flashcards', {
    phraseId: body[0].id,
  })
  await tester.request('POST', `/flashcards/${card.body.id}/reviews`, {
    ratings: [{ direction: 'hanzi_to_meaning', rating: 'good', reps: 0 }],
  })
})
afterEach(() => {
  delete process.env.DEBUG_TOOLS
})

const advance = (user: TestUser, days: unknown) =>
  user.request<Schedule>('POST', '/debug/advance', { days })
const schedule = async (user: TestUser) =>
  (await user.request<{ schedule: Schedule | null }>('GET', '/debug/schedule'))
    .body.schedule

test('a user can let days pass or jump to the next due answer', async () => {
  const before = (await schedule(tester))!
  expect(before.dueNow).toBe(1)
  expect(before.nextDueInDays).toBeGreaterThan(1)

  const later = await advance(tester, 1)
  expect(later.body.dueNow).toBe(1)
  expect(later.body.nextDueInDays).toBeCloseTo(before.nextDueInDays! - 1, 2)

  const due = { dueNow: 2, nextDueInDays: null }
  expect((await advance(tester, 'next-due')).body).toEqual(due)
  expect((await advance(tester, 'next-due')).body).toEqual(due)
  expect((await advance(tester, -1)).status).toBe(422)
})

test('the tools change nobody else and are missing when turned off', async () => {
  const other = await createUser()
  const before = (await schedule(tester))!.nextDueInDays!
  await advance(other, 1)
  expect((await schedule(tester))!.nextDueInDays).toBeCloseTo(before, 2)

  delete process.env.DEBUG_TOOLS
  expect(await schedule(tester)).toBeNull()
  expect((await advance(tester, 1)).status).toBe(404)
})
