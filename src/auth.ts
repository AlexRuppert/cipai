import { db } from '@/server/db/connection' // your drizzle instance
import { PhraseMaintenance } from '@/server/api/dictionary/phrases/phraseMaintenance'
import * as schema from '@/server/db/schema'
import { trustedOrigins } from '@/server/env'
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
  // each day of use extends it again
  session: { expiresIn: 30 * 24 * 60 * 60 },
  plugins: [username()],
  disabledPaths: ['/is-username-available'],
  trustedOrigins: trustedOrigins(process.env),
  user: {
    deleteUser: {
      enabled: true,
      afterDelete: async () => PhraseMaintenance.removeUnusedRetired(),
    },
  },
})

// `derive` runs before the request is validated, unlike `resolve`.
export const authMacro = new Elysia().derive(
  { as: 'scoped' }, // <-- propagates to EVERY .use()'r, transitively
  async ({ request, set, status }) => {
    const { headers, response: session } = await auth.api.getSession({
      headers: request.headers,
      returnHeaders: true,
    })
    // Once a day the session is extended. Without its new cookie, the browser would
    // still sign the user out 30 days after the login.
    const cookies = headers.getSetCookie()
    if (session && cookies.length) set.headers['set-cookie'] = cookies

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
