import { migrate } from 'drizzle-orm/bun-sqlite/migrator'
import db, { rawDb } from './connection'
import { copyBeforeMigrating } from './copy-database'

/** True when the tables exist but drizzle has no record of creating them. */
function isUntrackedExistingDatabase(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'query' in error &&
    typeof error.query === 'string' &&
    error.query.includes('CREATE TABLE `account`') &&
    'cause' in error &&
    String(error.cause).includes('already exists')
  )
}

export async function runMigrations(migrationsFolder = './drizzle/migrations') {
  copyBeforeMigrating(rawDb, migrationsFolder)
  // A migration that rebuilds a table drops the old one, which would cascade.
  // The setting cannot change inside the migration's own transaction.
  rawDb.run('PRAGMA foreign_keys = OFF;')
  try {
    await migrate(db, { migrationsFolder })
  } catch (error) {
    if (!isUntrackedExistingDatabase(error)) throw error
    throw new Error(
      'This database has tables but no migration history, so it cannot be ' +
        'updated. Move the file away and run "bun run db:init" to create a new one.',
      { cause: error },
    )
  } finally {
    rawDb.run('PRAGMA foreign_keys = ON;')
  }
}
