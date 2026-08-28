import type { Config } from 'drizzle-kit'

export default {
  schema: './src/server/db/schema.ts',
  out: './db/sqlite/migrations',
  dialect: 'sqlite',
  dbCredentials: {
    url: process.env.DB || './db/sqlite/db.sqlite',
  },
} satisfies Config
