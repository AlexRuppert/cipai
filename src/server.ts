import '@/server/env-check' // must stay first: other imports open the database
import { configureLogging } from './logger/logger'
import { createApp } from './server/app'
import { initializePhraseDefinitionsFts } from './server/db/fts'
import { runMigrations } from './server/db/migration'

await runMigrations()
initializePhraseDefinitionsFts()

await configureLogging()

const app = createApp({
  staticAssets: process.env.NODE_ENV === 'production' ? 'ui' : 'dist/ui',
}).listen(Number(process.env.PORT))

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
)
