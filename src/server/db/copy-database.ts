import type { Database } from 'bun:sqlite'
import { existsSync, readdirSync, rmSync, statfsSync, statSync } from 'node:fs'
import { dirname } from 'node:path'

const MIGRATIONS = '__drizzle_migrations'

function hasNewMigrations(database: Database, migrationsFolder: string) {
  const isTracked = database
    .query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(MIGRATIONS)
  // nothing to lose in an empty database, and an untracked one is refused later
  if (!isTracked || !existsSync(migrationsFolder)) return false
  const applied = new Set(
    database
      .query<{ name: string }, []>(`SELECT name FROM ${MIGRATIONS}`)
      .all()
      .map(({ name }) => name),
  )
  return readdirSync(migrationsFolder, { withFileTypes: true }).some(
    (entry) => entry.isDirectory() && !applied.has(entry.name),
  )
}

/**
 * Copies the database beside itself if migrations are about to change it, and replaces the copy
 * of the last time. Without enough space, it only warns: the snapshots of the volume are left.
 */
export function copyBeforeMigrating(
  database: Database,
  migrationsFolder: string,
): string | undefined {
  const file = database.filename
  if (!file || file === ':memory:') return
  if (!hasNewMigrations(database, migrationsFolder)) return
  const copy = `${file}.before-migration`
  rmSync(copy, { force: true })
  const { bavail, bsize } = statfsSync(dirname(file))
  // the migration itself needs room as well
  if (bavail * bsize < statSync(file).size * 2) {
    console.warn('Not enough space to copy the database before its migration.')
    return
  }
  database.query('VACUUM INTO ?').run(copy)
  return copy
}
