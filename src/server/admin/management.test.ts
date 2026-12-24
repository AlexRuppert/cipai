import { createUser, phraseInput, type TestUser } from '@/test/api'
import { PhraseMaintenance } from '@/server/api/dictionary/phrases/phraseMaintenance'
import { findOrphans } from '@/server/db/orphans'
import { rawDb } from '@/server/db/connection'
import { describe, expect, test } from 'bun:test'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { advanceSchedules, findUserId, removeAccount } from './management'

const count = (table: string) =>
  rawDb.query<{ n: number }, []>(`SELECT count(*) AS n FROM ${table}`).get()!.n

const PERSONAL_TABLES = [
  'user',
  'account',
  'session',
  'flashcards',
  'flashcard_directions',
  'flashcards_to_tags',
  'tags',
  'user_settings',
]

test('removing a user leaves nothing of theirs behind and nothing else changed', async () => {
  const other = await createUser()
  const { body: phrases } = await other.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('树', 'shu4', 'tree')] },
  )
  const addTaggedCard = async (user: typeof other) => {
    await user.request('POST', '/tags', { name: 'nature' })
    await user.request('PATCH', '/settings', { sessionMinutes: 10 })
    const card = await user.request('POST', '/flashcards', {
      phraseId: phrases[0].id,
      tagNames: ['nature'],
    })
    expect(card.status).toBe(200)
  }
  await addTaggedCard(other)
  const before = [...PERSONAL_TABLES, 'phrases'].map(count)

  const leaving = await createUser()
  await addTaggedCard(leaving)
  expect(removeAccount(leaving.id)).toBe(true)

  expect([...PERSONAL_TABLES, 'phrases'].map(count)).toEqual(before)
  expect(findOrphans()).toEqual([])
  expect(removeAccount(leaving.id)).toBe(false)
})

test('a user who deletes their own account leaves no retired phrase behind', async () => {
  const user = await createUser()
  const { body: phrases } = await user.request<{ id: number; key: string }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('自删', 'zi4 shan1', 'to delete oneself')] },
  )
  await user.request('POST', '/flashcards', { phraseId: phrases[0].id })
  expect(PhraseMaintenance.deletePhrase(phrases[0].key)).toBe('retired')

  const before = count('phrases')
  const password = 'password123'
  const { status } = await user.request('POST', '/auth/delete-user', {
    password,
  })
  expect(status).toBe(200)
  expect(count('phrases')).toBe(before - 1)
  expect(findOrphans()).toEqual([])
})

describe('advancing schedules', () => {
  type Card = FlashcardDto.Output.Get

  async function createLearner() {
    const user = await createUser()
    const { body: phrases } = await user.request<{ id: number }[]>(
      'POST',
      '/dictionary/phrases',
      { phrases: [phraseInput('时', 'shi2', 'time')] },
    )
    await user.request('POST', '/flashcards', { phraseId: phrases[0].id })
    return user
  }

  /** The Hanzi to meaning direction, if its card is due now. */
  async function dueReading(user: TestUser) {
    const { status, body } = await user.request<{ items: Card[] }>(
      'GET',
      '/flashcards/scheduled?dueInDays=0',
    )
    expect(status).toBe(200) // the session outlives the simulated months
    const reading = body.items[0]?.directions.find(
      (d) => d.direction === 'hanzi_to_meaning',
    )
    return reading && new Date(reading.due) <= new Date()
      ? { cardId: body.items[0].id, reps: reading.reps }
      : null
  }

  async function rate(user: TestUser, rating: 'again' | 'good') {
    const due = (await dueReading(user))!
    const { status, body } = await user.request<Card>(
      'POST',
      `/flashcards/${due.cardId}/reviews`,
      {
        ratings: [{ direction: 'hanzi_to_meaning', rating, reps: due.reps }],
      },
    )
    expect(status).toBe(200)
    return body.directions.find((d) => d.direction === 'hanzi_to_meaning')!
      .scheduledDays
  }

  test('makes a word come back later after each success and soon after a lapse', async () => {
    const user = await createLearner()
    const intervals: number[] = []
    for (let review = 0; review < 4; review++) {
      const days = await rate(user, 'good')
      intervals.push(days)
      advanceSchedules(user.id, days * 0.9)
      expect(await dueReading(user)).toBeNull()
      advanceSchedules(user.id, days * 0.1 + 0.001)
      expect(await dueReading(user)).not.toBeNull()
    }
    expect(intervals).toEqual(intervals.toSorted((a, b) => a - b))
    expect(intervals[0]).toBeGreaterThan(1)
    expect(intervals[3]).toBeGreaterThan(60)
    expect(await rate(user, 'again')).toBeLessThan(2)

    const elapsed = rawDb
      .query<{ days: number }, [string]>(
        `SELECT l.elapsed_days AS days FROM flashcard_review_logs l
         JOIN flashcard_directions d ON d.id = l.flashcard_direction_id
         JOIN flashcards f ON f.id = d.flashcard_id
         WHERE f.user_id = ? ORDER BY l.id`,
      )
      .all(user.id)
      .map(({ days }) => days)
    expect(elapsed).toHaveLength(5)
    for (const [i, days] of [0, ...intervals].entries()) {
      expect(elapsed[i]).toBeCloseTo(days, 1)
    }
  })

  test('changes nobody else and refuses invalid input', async () => {
    const user = await createLearner()
    const other = await createLearner()
    const before = (await other.request('GET', '/flashcards')).body
    advanceSchedules(user.id, 5)
    expect((await other.request('GET', '/flashcards')).body).toEqual(before)

    expect(() => findUserId('nobody_here')).toThrow('No user')
    expect(() => advanceSchedules(user.id, -1)).toThrow('0 or more')
    expect(() => advanceSchedules(user.id, NaN)).toThrow('0 or more')
  })
})
