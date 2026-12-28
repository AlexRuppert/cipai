// Adds and deletes entries, cards, tags and users in a random but always equal order. After
// each step nothing may be left that belonged only to what was deleted.
import {
  createUser,
  phraseInput,
  segmentInput,
  type TestUser,
} from '@/test/api'
import { expect, test } from 'bun:test'
import { PhraseMaintenance } from '@/server/api/dictionary/phrases/phraseMaintenance'
import { LibraryService } from '@/server/api/flashcards/library.service'
import { ReviewService } from '@/server/api/flashcards/review.service'
import { rawDb } from '@/server/db/connection'
import { findOrphans } from '@/server/db/orphans'
import { removeAccount } from './management'

const names = (sql: string) =>
  rawDb
    .query<{ name: string }, []>(sql)
    .all()
    .map(({ name }) => name)
/** Found in the database, so that a new table is checked too. */
const TABLES = names(
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '%fts%'",
)
const PERSONAL = TABLES.filter((table) =>
  names(`PRAGMA table_info("${table}")`).includes('user_id'),
)

const count = (sql: string, ...values: (string | number)[]) =>
  rawDb.query<{ n: number }, typeof values>(sql).get(...values)!.n

function expectNoLeftovers(goneUsers: string[]) {
  expect(findOrphans()).toEqual([])
  expect(
    names(
      `SELECT char_text AS name FROM phrases WHERE is_retired = 1
       AND id NOT IN (SELECT phrase_id FROM flashcards)
       AND id NOT IN (SELECT segment_id FROM phrases_to_segments)`,
    ),
  ).toEqual([])
  for (const table of PERSONAL) {
    for (const id of goneUsers) {
      const sql = `SELECT count(*) AS n FROM "${table}" WHERE user_id = ?`
      expect([table, count(sql, id)]).toEqual([table, 0])
    }
  }
  // fails if the search index has other entries than the dictionary
  rawDb.run(
    "INSERT INTO phrases_definitions_fts(phrases_definitions_fts, rank) VALUES('integrity-check', 1)",
  )
}

test('nothing is left behind after deletions in any order', async () => {
  let seed = 3
  const random = () =>
    (seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff) / 0x80000000
  const pick = <T>(values: readonly T[]) =>
    values[Math.floor(random() * values.length)]!

  const part = (charText: string, order: number) =>
    segmentInput(charText, 'yi1', `part ${charText}`, order)
  // longer phrases share their parts
  const entries = [
    phraseInput('仨', 'yi1', 'part 仨'),
    phraseInput('俩', 'yi1', 'part 俩'),
    {
      ...phraseInput('仨俩', 'yi1yi1', 'x'),
      segments: [part('仨', 0), part('俩', 1)],
    },
    {
      ...phraseInput('俩仨', 'yi1yi1', 'y'),
      segments: [part('俩', 0), part('仨', 1)],
    },
    {
      ...phraseInput('仨俩俩仨', 'yi1yi1yi1yi1', 'z'),
      segments: [
        { ...phraseInput('仨俩', 'yi1yi1', 'x'), order: 0, pos: 'noun' },
        { ...phraseInput('俩仨', 'yi1yi1', 'y'), order: 1, pos: 'noun' },
      ],
    },
  ]
  const users: TestUser[] = [await createUser(), await createUser()]
  const gone: string[] = []
  const counts: Record<string, number> = {}
  /** Ids of entries that exist, also retired ones. */
  const phraseIds = () =>
    rawDb
      .query<{ id: number }, []>(
        `SELECT id FROM phrases WHERE char_text IN (${entries.map((e) => `'${e.charText}'`)})`,
      )
      .all()
      .map(({ id }) => id)
  const send = async (
    user: TestUser,
    ...request: [string, string, unknown?]
  ) => {
    const { status, body } = await user.request<never>(...request)
    if (status >= 300) throw new Error(`${request[1]} failed: ${status}`)
    return body
  }

  const add = {
    entry: (user: TestUser) =>
      send(user, 'POST', '/dictionary/phrases', { phrases: [pick(entries)] }),
    async card(user: TestUser) {
      const ids = phraseIds()
      if (!ids.length) return
      const tagNames = ['one', 'two']
      await send(user, 'POST', '/tags', { name: pick(tagNames) })
      if (random() < 0.4) {
        const chosen = ids.filter(() => random() < 0.6)
        if (!chosen.length) return
        await send(user, 'POST', '/flashcards/many', {
          phraseIds: chosen,
          tagNames,
        })
        return
      }
      const { id } = (await send(user, 'POST', '/flashcards', {
        phraseId: pick(ids),
        tagNames,
      })) as { id: number }
      const note = { before: null, note: 'aid' }
      await user.request('PUT', `/flashcards/${id}/note`, note)
      ReviewService.review(
        id,
        [{ direction: 'hanzi_to_meaning', reps: 0, rating: 'good' }],
        user.id,
      )
    },
    async mark(user: TestUser) {
      const ids = phraseIds()
      if (!ids.length) return
      await send(user, 'PUT', '/reader/known', {
        phraseIds: ids,
        isKnown: true,
      })
      // refused if it is there already
      await user.request('POST', '/word-lists', {
        name: 'list',
        words: [{ charText: '仨' }, { charText: '俩', section: 'section' }],
      })
      await send(user, 'POST', '/reader/texts', { content: '仨俩' })
      await send(user, 'PUT', '/suggestions/skipped', {
        phraseId: pick(ids),
        isSkipped: true,
      })
    },
  }
  const remove = {
    entry() {
      const keys = names(
        `SELECT key AS name FROM phrases WHERE id IN (${phraseIds()})`,
      )
      if (keys.length) PhraseMaintenance.deletePhrase(pick(keys))
    },
    async card(user: TestUser) {
      const { items } = await LibraryService.all({}, user.id)
      if (items.length) {
        await send(user, 'DELETE', `/flashcards/${pick(items).id}`)
      }
    },
    async tag(user: TestUser) {
      const tags = (await send(user, 'GET', '/tags')) as { id: number }[]
      if (tags.length) await send(user, 'DELETE', `/tags/${pick(tags).id}`)
    },
    async list(user: TestUser) {
      const lists = (await send(user, 'GET', '/word-lists')) as { id: number }[]
      if (lists.length)
        await send(user, 'DELETE', `/word-lists/${pick(lists).id}`)
    },
    async user(user: TestUser) {
      if (random() < 0.5) expect(removeAccount(user.id)).toBe(true)
      else {
        const password = 'password123'
        await send(user, 'POST', '/auth/delete-user', { password })
      }
      gone.push(user.id)
      users[users.indexOf(user)] = await createUser()
    },
  }

  for (let step = 0; step < 150; step++) {
    const user = pick(users)
    if (random() < 0.5) {
      await add[pick(['entry', 'entry', 'card', 'card', 'mark'] as const)](user)
    } else {
      const kind = pick([
        'entry',
        'entry',
        'entry',
        'card',
        'card',
        'card',
        'card',
        'tag',
        'list',
        'user',
      ] as const)
      counts[kind] = (counts[kind] ?? 0) + 1
      await remove[kind](user)
    }
    expectNoLeftovers(gone)
  }
  expect(Object.keys(counts)).toHaveLength(5)

  // once everything is deleted, nothing at all is left
  for (const { id } of users) removeAccount(id)
  for (const id of phraseIds()) {
    const [key] = names(`SELECT key AS name FROM phrases WHERE id = ${id}`)
    if (key) PhraseMaintenance.deletePhrase(key)
  }
  expect(phraseIds()).toEqual([])
  expectNoLeftovers([...gone, ...users.map(({ id }) => id)])
}, 20_000)
