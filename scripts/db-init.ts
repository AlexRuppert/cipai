// Brings the configured database to a usable state: applies migrations and seeds an
// empty dictionary, then creates the test account of `.env` with its library. Safe to run again; it never deletes anything.
import { createAllCharacters } from '@/seeding/characters'
import { createAllPhrases } from '@/seeding/phrases'
import { db } from '@/server/db/connection'
import { initializePhraseDefinitionsFts } from '@/server/db/fts'
import { runMigrations } from '@/server/db/migration'
import {
  charactersTable,
  flashcardsTable,
  phrasesTable,
  tagsTable,
} from '@/server/db/schema'
import { ensureTestAccount, restoreTestLibrary } from '@/seeding/test-library'
import { eq } from 'drizzle-orm'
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

if (process.env.TEST_USERNAME) {
  const userId = await ensureTestAccount()
  const isEmpty =
    (await db.$count(flashcardsTable, eq(flashcardsTable.userId, userId))) +
      (await db.$count(tagsTable, eq(tagsTable.userId, userId))) ===
    0
  if (isEmpty) await restoreTestLibrary(userId)
  console.log(
    `Test account ${process.env.TEST_USERNAME}: ${isEmpty ? 'test library added' : 'has cards or tags already, so nothing changed'}.`,
  )
}
