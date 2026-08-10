import { db } from '@/server/db/connection' // your drizzle instance
import * as schema from '@/server/db/schema'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { username } from 'better-auth/plugins'
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'sqlite',
    schema: schema,
  }),
  emailAndPassword: {
    enabled: true,
  },
  plugins: [username()],
  disabledPaths: ['/is-username-available'],
  trustedOrigins: ['http://localhost:5173'],
})
