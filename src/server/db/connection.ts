import config from '@/../drizzle.config'
import { logger } from '@/server/db/logger'
import { Database, constants } from 'bun:sqlite'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import { relations } from './relations'

const sqlite = new Database(config.dbCredentials.url, { create: true })
// Waits for a command of the CLI that is writing, instead of failing at once.
sqlite.run('PRAGMA busy_timeout = 5000;')
sqlite.run('PRAGMA journal_mode = WAL;')
// Off by default in SQLite, and needed for the schema's cascading deletes.
sqlite.run('PRAGMA foreign_keys = ON;')
sqlite.fileControl(constants.SQLITE_FCNTL_PERSIST_WAL, 0)

export const db = drizzle({ client: sqlite, logger, relations })
/** The database itself or a running transaction. */
export type DbExecutor = Pick<
  typeof db,
  'insert' | 'select' | 'update' | 'delete'
>
export const closeDb = () => sqlite.close()
export const rawDb = sqlite

export default db
