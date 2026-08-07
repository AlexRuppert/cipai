import { Elysia } from 'elysia'

import { dictionaryController } from '@/server/api/dictionary/dictionary.controller'
import '@/server/api/formats'
import { tagsController } from '@/server/api/tags/tags.controller'
import { elysiaHelmet } from 'elysiajs-helmet'
import { auth } from './auth'
import { configureLogging } from './logger/logger'

await configureLogging()
const api = new Elysia({ prefix: '/api' })
  .use(dictionaryController)
  .use(tagsController)

const app = new Elysia()
  .mount(auth.handler)
  .macro({
    auth: {
      async resolve({ status, request: { headers } }) {
        const session = await auth.api.getSession({
          headers,
        })
        if (!session) return status(401)
        return {
          user: session.user,
          session: session.session,
        }
      },
    },
  })
  .use(elysiaHelmet({}))
  .use(api)
  .get('/user', ({ user }) => user, {
    auth: true,
  })
  .listen(Number(process.env.PORT))

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
)
export type App = typeof app
