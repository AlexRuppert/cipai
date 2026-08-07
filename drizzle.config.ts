import type { Config } from 'drizzle-kit'

export default {
  schema: './src/server/db/schema.ts',
  out: './sqlite/migrations',
  dialect: 'sqlite',
  dbCredentials: {
    url: Bun.env.DB || './sqlite/db.sqlite',
  },
} satisfies Config
