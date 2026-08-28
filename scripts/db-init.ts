/// <reference types="node" />
import { dirname, resolve } from 'node:path'
import { existsSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import config from '../drizzle.config'

const migrationsDir = resolve(process.cwd(), 'sqlite', 'migrations')
if (!existsSync(migrationsDir)) {
  mkdirSync(migrationsDir, { recursive: true })
  console.log(`Created migrations directory: ${migrationsDir}`)
}

const dbUrl = process.env.DB || config.dbCredentials.url

if (dbUrl === ':memory:') {
  console.log(
    'DB is configured as in-memory; skipping file-based DB initialization.',
  )
  process.exit(0)
}

const dbPath = resolve(process.cwd(), dbUrl)
const dbDir = dirname(dbPath)

if (!existsSync(dbDir)) {
  mkdirSync(dbDir, { recursive: true })
  console.log(`Created DB directory: ${dbDir}`)
}

if (existsSync(dbPath)) {
  console.log(`Database already exists: ${dbPath}`)
  process.exit(0)
}

console.log(`Database not found: ${dbPath}`)
console.log('Running drizzle-kit push to initialize the database...')

const result = spawnSync(process.execPath, ['x', 'drizzle-kit', 'push'], {
  stdio: 'inherit',
  shell: false,
})

if (result.error) {
  console.error('Failed to run drizzle-kit push:', result.error.message)
  process.exit(1)
}

if (result.status !== 0) {
  process.exit(result.status ?? 1)
}

console.log('Database initialization complete.')
