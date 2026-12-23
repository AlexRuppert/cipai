import '@/test/api'
import { expect, test } from 'bun:test'
import { rawDb } from './connection'
import { runMigrations } from './migration'

test('explains how to fix a database without migration history', async () => {
  rawDb.run('ALTER TABLE __drizzle_migrations RENAME TO hidden_migrations')
  try {
    const error = await runMigrations().catch((e: unknown) => e)
    expect(String(error)).toContain('no migration history')
  } finally {
    rawDb.run('DROP TABLE IF EXISTS __drizzle_migrations')
    rawDb.run('ALTER TABLE hidden_migrations RENAME TO __drizzle_migrations')
  }
})

test('enforces foreign keys again after migrating, even after a failure', async () => {
  const enforced = () => rawDb.query('PRAGMA foreign_keys').get()
  await runMigrations()
  expect(enforced()).toEqual({ foreign_keys: 1 })
  await runMigrations('./does-not-exist').catch(() => {})
  expect(enforced()).toEqual({ foreign_keys: 1 })
})
