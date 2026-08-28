import { db } from '@/server/db/connection' // your drizzle instance
import * as schema from '@/server/db/schema'
import { betterAuth, type User } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { username } from 'better-auth/plugins'
import Elysia from 'elysia'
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
  trustedOrigins: [
    process.env.BETTER_AUTH_URL ?? 'https://cipai.fly.dev/',
    'http://localhost:5173',
  ],
  user: {
    deleteUser: {
      enabled: true,
    },
  },
})

export const authMacro = new Elysia().resolve(
  { as: 'scoped' }, // <-- propagates to EVERY .use()'r, transitively
  async ({ request, status }) => {
    const session = await auth.api.getSession({
      headers: request.headers,
    })

    // Returning `status(401, ...)` here short-circuits the
    // request with a typed error response — no need to repeat
    // this check in every handler.
    if (!session) return status(401, 'Unauthorized')

    return {
      // Whatever shape you return becomes concretely-typed
      // context wherever `auth: true` is used.
      user: session.user as User,
    }
  },
)
