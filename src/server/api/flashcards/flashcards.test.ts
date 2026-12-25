import { app, createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { rawDb } from '@/server/db/connection'
import { advanceSchedules } from '@/server/admin/management'
import { RetentionLevels } from '@/lib/settings/user-settings'
import { findOrphans } from '@/server/db/orphans'
import type { TagDto } from '../tags/tags.schema'
import type { FlashcardDto } from './flashcards.schema'

type Flashcard = FlashcardDto.Output.Get

let alice: TestUser
let bob: TestUser
let phraseIds: number[]

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const { body } = await alice.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        phraseInput('一', 'yi1', 'one'),
        phraseInput('二', 'er4', 'two'),
        phraseInput('三', 'san1', 'three'),
      ],
    },
  )
  phraseIds = body.map((phrase) => phrase.id)
})

type Page = { items: Flashcard[]; total: number }

const dueInMinutes = ({ due }: { due: Date }) =>
  (new Date(due).getTime() - Date.now()) / 60_000

async function addCard(user: TestUser, phraseId: number) {
  const { status, body } = await user.request<Flashcard>(
    'POST',
    '/flashcards',
    { phraseId },
  )
  expect(status).toBe(200)
  return body
}

describe('flashcards', () => {
  test('are not created at all when a later step fails', async () => {
    const user = await createUser()
    const log = spyOn(console, 'error').mockImplementation(() => {})
    rawDb.run(`CREATE TRIGGER fail_directions BEFORE INSERT ON flashcard_directions
               BEGIN SELECT RAISE(ABORT, 'internal detail'); END`)
    try {
      const { status, body } = await user.request('POST', '/flashcards', {
        phraseId: phraseIds[0],
      })
      expect(status).toBe(500)
      expect(JSON.stringify(body)).not.toContain('internal detail')
      expect(log).toHaveBeenCalled()
    } finally {
      rawDb.run('DROP TRIGGER fail_directions')
      log.mockRestore()
    }
    expect((await user.request('GET', '/flashcards')).body).toEqual({
      items: [],
      total: 0,
      excluded: 0,
    })
  })

  test('start with five directions and are reused per user and phrase', async () => {
    const card = await addCard(alice, phraseIds[0])
    expect(card.directions).toHaveLength(5)
    expect((await addCard(alice, phraseIds[0])).id).toBe(card.id)
    expect((await addCard(bob, phraseIds[0])).id).not.toBe(card.id)
  })

  test('are invisible to other users', async () => {
    const card = await addCard(alice, phraseIds[1])
    expect((await alice.request('GET', `/flashcards/${card.id}`)).status).toBe(
      200,
    )
    expect((await bob.request('GET', `/flashcards/${card.id}`)).status).toBe(
      404,
    )

    const { body } = await bob.request<Page>('GET', '/flashcards')
    expect(body.items.map((c) => c.id)).not.toContain(card.id)
  })

  test("cannot be tagged by others or with another user's tag", async () => {
    const card = await addCard(alice, phraseIds[1])
    const { body: bobTag } = await bob.request<TagDto.Output.Get>(
      'POST',
      '/tags',
      {
        name: 'bob',
      },
    )
    const path = `/flashcards/${card.id}/tags`
    const body = { tagIds: [bobTag.id] }

    expect((await bob.request('POST', path, body)).status).toBe(404)
    const own = await alice.request<Flashcard>('POST', path, body)
    expect(own.body.tags).toEqual([])
  })

  test('are found by text even if the dictionary has many better matches', async () => {
    const owner = await createUser()
    const { body } = await owner.request<{ id: number }[]>(
      'POST',
      '/dictionary/phrases',
      {
        phrases: Array.from({ length: 60 }, (_, i) => ({
          ...phraseInput(`众${i}`, `zhong4${i}`, 'crowded'),
          rank: i,
        })),
      },
    )
    const card = await addCard(owner, body[59].id)
    const result = await owner.request<Page>(
      'GET',
      '/flashcards?phraseQuery=crowded',
    )
    expect(result.body.items.map((c) => c.id)).toEqual([card.id])
  })

  test('are removed with schedules, history and tag assignments, by their owner only', async () => {
    const owner = await createUser()
    const count = () =>
      [
        'flashcards',
        'flashcard_directions',
        'flashcard_review_logs',
        'flashcards_to_tags',
      ].map(
        (table) =>
          rawDb
            .query<{ n: number }, []>(`SELECT count(*) AS n FROM ${table}`)
            .get()!.n,
      )
    const before = count()
    const card = await addCard(owner, phraseIds[0])
    const { body: tag } = await owner.request<TagDto.Output.Get>(
      'POST',
      '/tags',
      { name: 'kept' },
    )
    await owner.request('POST', `/flashcards/${card.id}/tags`, {
      tagIds: [tag.id],
    })
    rawDb.run(
      `INSERT INTO flashcard_review_logs
       (flashcard_direction_id, rating, reviewed_at, elapsed_days, scheduled_days, state, state_after)
       VALUES (?, 'good', '2026-01-01T00:00:00.000Z', 0, 4.8, 'new', 'reviewing')`,
      [card.directions[0].id],
    )

    const path = `/flashcards/${card.id}`
    expect((await bob.request('DELETE', path)).status).toBe(404)
    expect((await owner.request('GET', path)).status).toBe(200)

    expect((await owner.request('DELETE', path)).status).toBe(200)
    expect((await owner.request('DELETE', path)).status).toBe(404)
    expect(count()).toEqual(before)
    expect(findOrphans()).toEqual([])
    expect((await owner.request('GET', `/tags/${tag.id}`)).status).toBe(200)
  })

  test('keep the second FSRS-7 memory value and intervals of part of a day', async () => {
    const owner = await createUser()
    const card = await addCard(owner, phraseIds[0])
    expect(card.directions[0].stabilityFast).toBe(0)
    rawDb.run(
      'UPDATE flashcard_directions SET stability_fast = 3.1, scheduled_days = 0.67 WHERE flashcard_id = ?',
      [card.id],
    )
    const { status, body } = await owner.request<Flashcard>(
      'GET',
      `/flashcards/${card.id}`,
    )
    expect(status).toBe(200)
    expect(body.directions[0]).toMatchObject({
      stabilityFast: 3.1,
      scheduledDays: 0.67,
    })
  })

  test("scheduled cards are not crowded out by other users' cards", async () => {
    const busy = await createUser()
    const late = await createUser()
    for (const id of phraseIds) await addCard(busy, id)
    const card = await addCard(late, phraseIds[2])

    const { body } = await late.request<Page>(
      'GET',
      '/flashcards/scheduled?dueInDays=7',
    )
    expect(body.items.map((c) => c.id)).toEqual([card.id])
  })

  test.each(['/flashcards?', '/flashcards/scheduled?dueInDays=7&'])(
    'come in pages with the total: %s',
    async (path) => {
      const owner = await createUser()
      for (const id of phraseIds) await addCard(owner, id)
      const page = async (query: string) =>
        (await owner.request<Page>('GET', path + query)).body

      const all = await page('')
      const first = await page('limit=2')
      const second = await page('limit=2&offset=2')

      expect(all.items).toHaveLength(3)
      expect([first.total, second.total]).toEqual([3, 3])
      expect([...first.items, ...second.items].map((c) => c.id)).toEqual(
        all.items.map((c) => c.id),
      )
    },
  )
})

test('scheduled cards can be searched, and only the own ones are found', async () => {
  const owner = await createUser()
  const other = await createUser()
  for (const id of phraseIds) await addCard(owner, id)
  await addCard(other, phraseIds[0])
  const search = async (user: TestUser, text: string) =>
    (
      await user.request<Page>(
        'GET',
        `/flashcards/scheduled?dueInDays=7&phraseQuery=${encodeURIComponent(text)}`,
      )
    ).body

  const found = await search(owner, '二')
  expect(found.items.map((c) => c.phrase.charText)).toEqual(['二'])
  expect(found.total).toBe(1)
  expect((await search(other, '二')).items).toEqual([])
})

test('scheduled cards can be listed without the costly intervals', async () => {
  const owner = await createUser()
  await addCard(owner, phraseIds[0])
  const directions = async (query: string) =>
    (
      await owner.request<Page>(
        'GET',
        `/flashcards/scheduled?dueInDays=0${query}`,
      )
    ).body.items[0]!.directions

  expect((await directions(''))[0]!.intervals).toBeDefined()
  expect((await directions('&intervals=false'))[0]!.intervals).toBeUndefined()
})

describe('reviews', () => {
  const direction = (card: Flashcard, name: string) =>
    card.directions.find((d) => d.direction === name)!
  const rate = (name: string, rating: string, reps = 0) => ({
    direction: name,
    rating,
    reps,
  })
  const history = (card: Flashcard) =>
    rawDb
      .query<{ rating: string; state: string; state_after: string }, [number]>(
        `SELECT l.rating, l.state, l.state_after FROM flashcard_review_logs l
         JOIN flashcard_directions d ON d.id = l.flashcard_direction_id
         WHERE d.flashcard_id = ? ORDER BY l.id`,
      )
      .all(card.id)

  let owner: TestUser
  let card: Flashcard
  let path: string
  beforeEach(async () => {
    owner = await createUser()
    card = await addCard(owner, phraseIds[0])
    path = `/flashcards/${card.id}/reviews`
  })

  test('reschedule each rated direction by its own rating and keep the history', async () => {
    const { status, body } = await owner.request<Flashcard>('POST', path, {
      ratings: [
        rate('hanzi_to_meaning', 'good'),
        rate('hanzi_to_pinyin', 'again'),
      ],
    })
    expect(status).toBe(200)
    const good = direction(body, 'hanzi_to_meaning')
    const again = direction(body, 'hanzi_to_pinyin')
    expect(good).toMatchObject({ reps: 1, state: 'reviewing' })
    expect(again).toMatchObject({ reps: 1, state: 'learning' })
    expect(dueInMinutes(good)).toBeGreaterThan(24 * 60)
    expect(dueInMinutes(again)).toBeLessThan(10)
    expect(direction(body, 'meaning_to_hanzi')).toMatchObject(
      direction(card, 'meaning_to_hanzi'),
    )
    expect(history(card)).toEqual([
      { rating: 'good', state: 'new', state_after: 'reviewing' },
      { rating: 'again', state: 'new', state_after: 'learning' },
    ])
  })

  test('bring up Speak and Listen a day after all of Read is learned', async () => {
    const first = await owner.request<Flashcard>('POST', path, {
      ratings: [
        rate('hanzi_to_meaning', 'good'),
        rate('hanzi_to_pinyin', 'again'),
      ],
    })
    expect(direction(first.body, 'pinyin_to_meaning').due).toEqual(
      direction(card, 'pinyin_to_meaning').due,
    )
    // Easy ends learning at once, even after Again
    const { body } = await owner.request<Flashcard>('POST', path, {
      ratings: [rate('hanzi_to_pinyin', 'easy', 1)],
    })
    for (const name of [
      'meaning_to_hanzi',
      'meaning_to_pinyin',
      'pinyin_to_meaning',
    ]) {
      expect(dueInMinutes(direction(body, name))).toBeCloseTo(24 * 60, 0)
      expect(direction(body, name).reps).toBe(0)
    }
  })

  test('count once, even if the same answer is sent again', async () => {
    const body = { ratings: [rate('hanzi_to_meaning', 'good')] }
    expect((await owner.request('POST', path, body)).status).toBe(200)
    expect((await owner.request('POST', path, body)).status).toBe(409)
    expect(history(card)).toHaveLength(1)
  })

  test('save nothing if one of the ratings no longer applies', async () => {
    rawDb.run(
      "UPDATE flashcard_directions SET is_active = 0 WHERE flashcard_id = ? AND direction = 'hanzi_to_pinyin'",
      [card.id],
    )
    const good = rate('hanzi_to_meaning', 'good')
    for (const other of [
      rate('hanzi_to_pinyin', 'good'), // turned off
      rate('meaning_to_hanzi', 'good', 3), // reviewed elsewhere
      good, // twice in one request
    ]) {
      const body = { ratings: [good, other] }
      expect((await owner.request('POST', path, body)).status).toBe(409)
    }
    expect(history(card)).toEqual([])
  })

  describe('undone', () => {
    const undo = (user: TestUser, reps: number, ...names: string[]) =>
      user.request('POST', `${path}/undo`, {
        answers: names.map((name) => ({ direction: name, reps })),
      })
    const load = async () =>
      (await owner.request<Flashcard>('GET', `/flashcards/${card.id}`)).body
    const review = (reps: number, rating: string) =>
      owner.request('POST', path, {
        ratings: [
          rate('hanzi_to_meaning', rating, reps),
          rate('hanzi_to_pinyin', 'good', reps),
        ],
      })
    const READ = ['hanzi_to_meaning', 'hanzi_to_pinyin']

    test('restore the schedule exactly, also after time was skipped', async () => {
      const ratings = ['easy', 'good', 'again', 'good', 'easy']
      for (const [reps, rating] of ratings.entries()) {
        // the setting may change between an answer and its undo
        const retention = RetentionLevels[reps % 3]
        await owner.request('PATCH', '/settings', { retention })
        const before = await load()
        expect((await review(reps, rating)).status).toBe(200)
        expect((await undo(owner, reps + 1, ...READ)).status).toBe(200)
        const after = await load()
        expect(history(card)).toHaveLength(reps * 2)
        for (const name of READ) {
          expect(direction(after, name)).toEqual(direction(before, name))
        }
        await review(reps, rating)
        advanceSchedules(owner.id, 3.3)
      }
    })

    test('hold Speak and Listen back again', async () => {
      await review(0, 'good')
      await undo(owner, 1, ...READ)
      expect((await load()).directions.every((d) => d.reps === 0)).toBe(true)
      expect((await review(0, 'good')).status).toBe(200)
      const listen = direction(await load(), 'pinyin_to_meaning')
      expect(dueInMinutes(listen)).toBeCloseTo(24 * 60, 0)
    })

    test('restore forgotten counts and learning steps at every retention', async () => {
      await owner.request('PATCH', '/settings', { retention: 'thorough' })
      // the first Good does not end learning here, so Again forgets nothing
      await review(0, 'good')
      await review(1, 'again')
      const before = await load()
      expect(direction(before, READ[0])).toMatchObject({
        lapses: 0,
        state: 'learning',
      })
      await owner.request('PATCH', '/settings', { retention: 'normal' })
      await review(2, 'good')
      expect((await undo(owner, 3, ...READ)).status).toBe(200)
      expect((await load()).directions).toEqual(before.directions)
    })

    test('never take back an answer given on another device', async () => {
      const seen = async () => {
        const { reps, lastReview } = direction(await load(), READ[0])
        return { direction: READ[0], reps, lastReview }
      }
      await review(0, 'good')
      const answer = await seen()
      await owner.request('POST', `/flashcards/${card.id}/reset`)
      await Bun.sleep(2) // the answers must not have the same time
      await review(0, 'again')
      const after = await load()

      const answers = [answer]
      const { status } = await owner.request('POST', `${path}/undo`, {
        answers,
      })
      expect(status).toBe(409)
      const ratings = [{ ...answer, rating: 'good' }]
      expect((await owner.request('POST', path, { ratings })).status).toBe(409)
      expect(await load()).toEqual(after)

      const current = [await seen()]
      expect(
        (await owner.request('POST', `${path}/undo`, { answers: current }))
          .status,
      ).toBe(200)
    })

    test('are refused for answers saved before copies were kept', async () => {
      await review(0, 'good')
      rawDb.run(
        'UPDATE flashcard_review_logs SET schedule_before = NULL WHERE flashcard_direction_id = ?',
        [direction(card, READ[1]).id],
      )
      const before = await load()
      expect((await undo(owner, 1, ...READ)).status).toBe(409)
      expect(await load()).toEqual(before)
    })

    test('change nothing if repeated, outdated, incomplete or from others', async () => {
      await review(0, 'good')
      const before = await load()
      expect((await undo(bob, 1, ...READ)).status).toBe(404)
      expect((await undo(owner, 2, ...READ)).status).toBe(409)
      expect((await undo(owner, 1, READ[0], READ[0])).status).toBe(409)
      expect((await undo(owner, 0, 'meaning_to_hanzi')).status).toBe(409)
      // the second one fails, so the first must be rolled back
      rawDb.run(
        'DELETE FROM flashcard_review_logs WHERE flashcard_direction_id = ?',
        [direction(card, READ[1]).id],
      )
      expect((await undo(owner, 1, ...READ)).status).toBe(409)
      expect(await load()).toEqual(before)
      expect((await undo(owner, 1, READ[0])).status).toBe(200)
      expect((await undo(owner, 1, READ[0])).status).toBe(409)
    })
  })

  test('are refused for skills that are still locked', async () => {
    const ratings = [rate('pinyin_to_meaning', 'good')]
    expect((await owner.request('POST', path, { ratings })).status).toBe(409)
    expect(history(card)).toEqual([])
  })

  test('are forgotten when the word is reset, by its owner only', async () => {
    const { body: tag } = await owner.request<TagDto.Output.Get>(
      'POST',
      '/tags',
      { name: 'stays' },
    )
    await owner.request('POST', `/flashcards/${card.id}/tags`, {
      tagIds: [tag.id],
    })
    const other = await addCard(owner, phraseIds[1])
    const ratings = [rate('hanzi_to_meaning', 'good')]
    await owner.request('POST', path, { ratings })
    await owner.request('POST', `/flashcards/${other.id}/reviews`, { ratings })

    const reset = `/flashcards/${card.id}/reset`
    expect((await bob.request('POST', reset)).status).toBe(404)
    expect(history(card)).toHaveLength(1)

    const { status, body } = await owner.request<Flashcard>('POST', reset)
    expect(status).toBe(200)
    expect(body.tags).toHaveLength(1)
    expect(history(card)).toEqual([])
    expect(history(other)).toHaveLength(1)
    for (const d of body.directions) {
      expect(d).toMatchObject({ reps: 0, state: 'new', lastReview: null })
      expect(dueInMinutes(d)).toBeLessThanOrEqual(0)
    }
  })

  test('follow the retention that their owner chose', async () => {
    const intervalAt = async (retention: string) => {
      await owner.request('PATCH', '/settings', { retention })
      const due = await owner.request<Page>(
        'GET',
        '/flashcards/scheduled?dueInDays=0',
      )
      return direction(due.body.items[0], 'hanzi_to_meaning').intervals!.good
    }
    const byDefault = await owner.request<Page>(
      'GET',
      '/flashcards/scheduled?dueInDays=0',
    )
    const normal = await intervalAt('normal')
    expect(
      direction(byDefault.body.items[0], 'hanzi_to_meaning').intervals!.good,
    ).toBe(normal)
    expect(await intervalAt('relaxed')).toBeGreaterThan(normal)
    const thorough = await intervalAt('thorough')
    expect(thorough).toBeLessThan(normal)

    const { body } = await owner.request<Flashcard>('POST', path, {
      ratings: [rate('hanzi_to_meaning', 'good')],
    })
    expect(direction(body, 'hanzi_to_meaning').scheduledDays).toBe(thorough)
  })

  test('tell beforehand when each rating would bring the answer back', async () => {
    const due = await owner.request<Page>(
      'GET',
      '/flashcards/scheduled?dueInDays=0',
    )
    const expected = direction(due.body.items[0], 'hanzi_to_meaning').intervals!
    expect(expected.easy).toBe(14)
    const { body } = await owner.request<Flashcard>('POST', path, {
      ratings: [rate('hanzi_to_meaning', 'good')],
    })
    const reviewed = direction(body, 'hanzi_to_meaning')
    expect(reviewed.scheduledDays).toBe(expected.good)
    expect(reviewed.intervals!.good).toBeGreaterThan(0)
  })

  test('are refused for the cards of others and for unknown ratings', async () => {
    const body = { ratings: [rate('hanzi_to_meaning', 'good')] }
    expect((await bob.request('POST', path, body)).status).toBe(404)
    for (const ratings of [
      [],
      [rate('hanzi_to_meaning', 'hard')],
      [rate('unknown', 'good')],
      [{ direction: 'hanzi_to_meaning', reps: 0 }],
    ]) {
      expect((await owner.request('POST', path, { ratings })).status).toBe(422)
    }
    expect(history(card)).toEqual([])
  })
})

test('a card is not scheduled for skills that are still locked', async () => {
  const owner = await createUser()
  const card = await addCard(owner, phraseIds[0])
  rawDb.run(
    "UPDATE flashcard_directions SET due = '2999-01-01T00:00:00.000Z' WHERE flashcard_id = ? AND direction LIKE 'hanzi%'",
    [card.id],
  )
  const due = await owner.request<Page>(
    'GET',
    '/flashcards/scheduled?dueInDays=7',
  )
  expect(due.body.items).toEqual([])
})

test('the server says what time it is, because the clock of a phone may differ', async () => {
  const owner = await createUser()
  const card = await addCard(owner, phraseIds[0])
  const { body } = await owner.request<{ now: string }>(
    'GET',
    '/flashcards/scheduled?dueInDays=0',
  )
  const now = new Date(body.now).getTime()
  expect(Math.abs(now - Date.now())).toBeLessThan(5000)
  expect(new Date(card.directions[0]!.due).getTime()).toBeLessThanOrEqual(now)
})

test('every due card is scheduled, however many there are', async () => {
  const owner = await createUser()
  const { body } = await owner.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: Array.from({ length: 25 }, (_, i) =>
        phraseInput(`多${i}`, `duo1${i}`, 'many'),
      ),
    },
  )
  for (const { id } of body) await addCard(owner, id)
  const due = await owner.request<Page>(
    'GET',
    '/flashcards/scheduled?dueInDays=0',
  )
  expect(due.body.items).toHaveLength(25)
})

describe('authentication', () => {
  test.each(['/flashcards', '/tags', '/dictionary/search?q=x'])(
    '%s requires a session',
    async (path) => {
      const response = await app.handle(
        new Request(`http://localhost/api${path}`),
      )
      expect(response.status).toBe(401)
    },
  )

  test('public sign-up is disabled', async () => {
    const response = await app.handle(
      new Request('http://localhost/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'x@example.test',
          name: 'x',
          password: 'password123',
        }),
      }),
    )
    expect(response.status).toBe(501)
  })
})
