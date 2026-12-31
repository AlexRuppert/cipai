import { Database } from 'bun:sqlite'
import { afterAll, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { copyBeforeMigrating } from './copy-database'

const folder = mkdtempSync(join(tmpdir(), 'cipai-copy-'))
const migrations = join(folder, 'migrations')
mkdirSync(join(migrations, '1_first'), { recursive: true })
const file = join(folder, 'test.db')
const database = new Database(file, { create: true })

afterAll(() => {
  database.close()
  rmSync(folder, { recursive: true, force: true })
})

test('the database is copied only before a migration that changes it', () => {
  const copy = `${file}.before-migration`
  // new and empty
  expect(copyBeforeMigrating(database, migrations)).toBeUndefined()

  database.run('CREATE TABLE __drizzle_migrations (name TEXT)')
  database.run("INSERT INTO __drizzle_migrations VALUES ('1_first')")
  database.run('CREATE TABLE words (text TEXT)')
  database.run("INSERT INTO words VALUES ('old')")
  expect(copyBeforeMigrating(database, migrations)).toBeUndefined()
  expect(existsSync(copy)).toBe(false)

  mkdirSync(join(migrations, '2_second'))
  for (const text of ['old', 'newer']) {
    database.run('UPDATE words SET text = ?', [text])
    expect(copyBeforeMigrating(database, migrations)).toBe(copy)
    const copied = new Database(copy, { readonly: true })
    expect(copied.query('SELECT text FROM words').get()).toEqual({ text })
    copied.close()
  }
})
