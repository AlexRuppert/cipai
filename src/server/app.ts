import '@/server/api/formats'
import { auth, authMacro } from '@/auth'
import { dictionaryController } from '@/server/api/dictionary/dictionary.controller'
import { flashcardsController } from '@/server/api/flashcards/flashcards.controller'
import { tagsController } from '@/server/api/tags/tags.controller'
import { staticPlugin } from '@elysia/static'
import { Elysia } from 'elysia'
import { elysiaHelmet, permission } from 'elysiajs-helmet'

/**
 * Builds the HTTP app without opening a port or touching the database, so tests
 * can call `createApp().handle(request)`. Startup work belongs in src/server.ts.
 */
export function createApp(options: { staticAssets?: string } = {}) {
  const root = new Elysia()
  if (options.staticAssets) {
    root.use(staticPlugin({ prefix: '/', assets: options.staticAssets }))
  }

  const api = new Elysia({ prefix: '/api' })
    .use(authMacro)
    .use(dictionaryController)
    .use(flashcardsController)
    .use(tagsController)

  return root
    .post('/api/auth/sign-up/email', ({ status }) => status(501)) //disallow sign up for now by overriding the default sign up route
    .mount(auth.handler)
    .use(
      elysiaHelmet({
        csp: {
          defaultSrc: [permission.SELF],
          connectSrc: [permission.SELF, 'https://api.deepseek.com'],
        },
      }),
    )
    .use(api)
}

export type App = ReturnType<typeof createApp>
