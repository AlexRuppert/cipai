// Brings the configured database to a usable state: applies migrations and seeds an
// empty dictionary. Safe to run again; it never deletes anything.
import { createAllCharacters } from '@/seeding/characters'
import { createAllPhrases } from '@/seeding/phrases'
import { db } from '@/server/db/connection'
import { initializePhraseDefinitionsFts } from '@/server/db/fts'
import { runMigrations } from '@/server/db/migration'
import { charactersTable, phrasesTable } from '@/server/db/schema'
import { existsSync } from 'node:fs'

await runMigrations()
initializePhraseDefinitionsFts()

if ((await db.$count(phrasesTable)) === 0) {
  if (!existsSync('dist/seeds/phrases.json')) await import('./generate-seeds')
  await createAllCharacters()
  await createAllPhrases()
}

console.log(
  `Database ready: ${await db.$count(phrasesTable)} phrases, ${await db.$count(charactersTable)} characters.`,
)
