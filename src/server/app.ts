import { join } from 'node:path'
import '@/server/api/formats'
import { auth, authMacro } from '@/auth'
import { compression } from '@/server/api/compression'
import { charactersController } from '@/server/api/characters/characters.controller'
import { dictionaryController } from '@/server/api/dictionary/dictionary.controller'
import { flashcardsController } from '@/server/api/flashcards/flashcards.controller'
import { errorHandling } from '@/server/api/errors'
import { debugController } from '@/server/api/debug/debug.controller'
import { grammarController } from '@/server/api/grammar/grammar.controller'
import { readerController } from '@/server/api/reader/reader.controller'
import { settingsController } from '@/server/api/settings/settings.controller'
import { statisticsController } from '@/server/api/statistics/statistics.controller'
import { suggestionsController } from '@/server/api/suggestions/suggestions.controller'
import { tagsController } from '@/server/api/tags/tags.controller'
import { listeningController } from '@/server/api/listening/listening.controller'
import { walkingController } from '@/server/api/walking/walking.controller'
import { tonesController } from '@/server/api/tones/tones.controller'
import { trainingController } from '@/server/api/training/training.controller'
import { wordListsController } from '@/server/api/word-lists/word-lists.controller'
import { staticPlugin } from '@elysia/static'
import { Elysia } from 'elysia'
import { elysiaHelmet, permission } from 'elysiajs-helmet'

/**
 * Builds the HTTP app without opening a port or touching the database, so tests
 * can call `createApp().handle(request)`. Startup work belongs in src/server.ts.
 */
export function createApp(options: { staticAssets?: string } = {}) {
  const root = new Elysia({
    // the default is 128 MB, which would be read even without a session
    serve: { maxRequestBodySize: 1024 * 1024 },
  })
    .use(errorHandling)
    .use(compression)
  if (options.staticAssets) {
    // Names in /assets contain a hash of the content; other files keep their name
    // between deployments, so browsers must check them each time.
    root
      .use(
        staticPlugin({
          prefix: '/assets',
          assets: join(options.staticAssets, 'assets'),
          directive: 'immutable',
          maxAge: 365 * 24 * 60 * 60,
        }),
      )
      .use(
        staticPlugin({
          prefix: '/',
          assets: options.staticAssets,
          ignorePatterns: [/\.(DS_Store|git|env)/, /^[\\/]assets[\\/]/],
          directive: 'no-cache',
          maxAge: null,
        }),
      )
  }

  const api = new Elysia({ prefix: '/api' })
    .use(authMacro)
    .use(dictionaryController)
    .use(charactersController)
    .use(flashcardsController)
    .use(tagsController)
    .use(tonesController)
    .use(listeningController)
    .use(walkingController)
    .use(trainingController)
    .use(wordListsController)
    .use(readerController)
    .use(grammarController)
    .use(suggestionsController)
    .use(statisticsController)
    .use(settingsController)
    .use(debugController)

  // Not `mount` or `all`: outside production, the static files have a route for every GET,
  // which comes before those for all methods.
  const handleAuth = ({ request }: { request: Request }) =>
    auth.handler(request)

  // The sound of a round for walking, which the app creates itself. Apart, as the types of the package do not know
  // this rule.
  const forMedia = { mediaSrc: [permission.SELF, 'blob:'] }

  return root
    .post('/api/auth/sign-up/email', ({ status }) => status(501)) //disallow sign up for now by overriding the default sign up route
    .get('/api/auth/*', handleAuth)
    .post('/api/auth/*', handleAuth, { parse: 'none' })
    .use(
      elysiaHelmet({
        csp: {
          defaultSrc: [permission.SELF],
          // for the natural voice, which runs as WebAssembly
          scriptSrc: [permission.SELF, "'wasm-unsafe-eval'"],
          ...forMedia,
          connectSrc: [
            permission.SELF,
            'https://api.deepseek.com',
            // the files of the natural voice, and where it sends the browser for them
            'https://huggingface.co',
            'https://*.hf.co',
          ],
        },
        // for speaking tones; without quotes, unlike `permission.SELF`
        permissionsPolicy: { microphone: ['self'] },
        // both together allow threads, without which the natural voice is slow
        coop: 'same-origin',
        customHeaders: { 'Cross-Origin-Embedder-Policy': 'require-corp' },
      }),
    )
    .use(api)
}

export type App = ReturnType<typeof createApp>
