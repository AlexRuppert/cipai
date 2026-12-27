import '@/server/env-check' // must stay first: other imports open the database
import { addExtraEntries } from './seeding/extra-entries'
import { createApp } from './server/app'
import { initializePhraseDefinitionsFts } from './server/db/fts'
import { runMigrations } from './server/db/migration'

await runMigrations()
initializePhraseDefinitionsFts()
await addExtraEntries()

const app = createApp({
  staticAssets: process.env.NODE_ENV === 'production' ? 'ui' : 'dist/ui',
})
// Static files load in the background; without this the first visitor can get a 404.
await app.modules
app.listen(Number(process.env.PORT))

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
)
