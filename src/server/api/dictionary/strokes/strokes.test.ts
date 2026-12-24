import { Database } from 'bun:sqlite'
import { createUser, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import type { StrokesDto } from './strokes.schema'

let user: TestUser
beforeAll(async () => {
  user = await createUser()
})

const get = (char: string) =>
  user.request<{ character: StrokesDto.Strokes | null }>(
    'GET',
    `/dictionary/strokes?char=${encodeURIComponent(char)}`,
  )

test('simplified and traditional characters have strokes in order', async () => {
  for (const [char, count] of [
    ['学', 8],
    ['學', 16],
  ] as const) {
    const { status, body } = await get(char)
    expect(status).toBe(200)
    expect(body.character?.char).toBe(char)
    expect(body.character?.strokes).toHaveLength(count)
    expect(body.character?.medians).toHaveLength(count)
  }
})

test('a character without data is no error, and other files are not read', async () => {
  for (const char of ['㐄', 'a', '..', '学学']) {
    expect(await get(char)).toEqual({ status: 200, body: { character: null } })
  }
  expect((await get('package')).status).toBe(422)
})

test('the packed file of the production image is read', async () => {
  const { readPacked } = await import('./strokes.service')
  using database = new Database(':memory:')
  database.run('CREATE TABLE strokes (char TEXT PRIMARY KEY, json BLOB)')
  database.run('INSERT INTO strokes VALUES (?, ?)', [
    '一',
    Bun.gzipSync('{"strokes":[]}'),
  ])
  expect(readPacked(database, '一')).toBe('{"strokes":[]}')
  expect(readPacked(database, '二')).toBeNull()
})
