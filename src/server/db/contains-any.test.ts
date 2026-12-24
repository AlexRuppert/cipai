import db from '@/server/db/connection'
import { sql } from 'drizzle-orm'
import { expect, test } from 'bun:test'
import { containsAny } from './contains'

const isIn = (text: string, chars: string[]) =>
  db.get<{ found: number }>(
    sql`SELECT ${containsAny(sql`${text}`, chars)} AS found`,
  )?.found === 1

test('finds texts with any of the characters', () => {
  expect(isIn('电影院', ['学', '影'])).toBe(true)
  expect(isIn('电影院', ['学', '校'])).toBe(false)
  expect(isIn('电影院', [])).toBe(false)
})

test('ignores what has a meaning in a pattern', () => {
  expect(isIn('电影院', ['^', '影'])).toBe(true)
  expect(isIn('电影院', [']', '*', '学'])).toBe(false)
  expect(isIn('电影院', ['*'])).toBe(false)
})
