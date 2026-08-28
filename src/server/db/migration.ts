import { pathToFileURL } from 'node:url'

import { migrate } from 'drizzle-orm/bun-sqlite/migrator'
import db from './connection'
export function resolveDatabaseUrl(databasePath = './db/sqlite/db.sqlite') {
  if (databasePath.startsWith('file:')) {
    return databasePath
  }

  return pathToFileURL(databasePath).href
}

export async function runMigrations(migrationsFolder = './drizzle/migrations') {
  return migrate(db, {
    migrationsFolder,
  })
}
