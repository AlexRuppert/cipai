import { dictionaryController } from '@/server/api/dictionary/dictionary.controller'
import '@/server/api/formats'
import { tagsController } from '@/server/api/tags/tags.controller'
import { Elysia } from 'elysia'
import { elysiaHelmet } from 'elysiajs-helmet'
import { auth } from './auth'
import { configureLogging } from './logger/logger'

await configureLogging()
const api = new Elysia({ prefix: '/api' })
  .use(dictionaryController)
  .use(tagsController)

const app = new Elysia()

  .post('/api/auth/sign-up/email', ({ status }) => status(501)) //disallow sign up for now by overriding the default sign up route
  .mount(auth.handler)
  .use(elysiaHelmet({}))

  .guard(
    {},
    (
      app, //everythinh that requries auth
    ) =>
      app
        .resolve(async ({ request: { headers }, status }) => {
          const session = await auth.api.getSession({
            headers,
          })
          if (!session) return status(401)
          return {
            user: session.user,
            session: session.session,
          }
        })
        .use(api),
  )

  .listen(Number(process.env.PORT))

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
)
export type App = typeof app
