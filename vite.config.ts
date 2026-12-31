import { defineConfig, loadEnv, type Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import mkcert from 'vite-plugin-mkcert'
import { VitePWA } from 'vite-plugin-pwa'
import { isolation } from './scripts/isolation.ts'
import { voiceLog } from './scripts/voices.ts'

const env = loadEnv(process.env.NODE_ENV!, process.cwd(), '')

/**
 * The dev server once registered a service worker, which browsers keep: it answers with an old
 * page that asks for a manifest. They look for a new version at its address and get this one,
 * which removes itself.
 */
const removeDevServiceWorker: Plugin = {
  name: 'remove-dev-service-worker',
  apply: 'serve',
  configureServer({ middlewares }) {
    middlewares.use('/dev-sw.js', (_, response) => {
      response.setHeader('Content-Type', 'text/javascript')
      response.setHeader('Cache-Control', 'no-store')
      response.end(`
        self.addEventListener('install', () => self.skipWaiting())
        self.addEventListener('activate', (event) => event.waitUntil((async () => {
          for (const name of await caches.keys())
            if (name.startsWith('workbox-')) await caches.delete(name)
          await self.registration.unregister()
        })()))
      `)
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    svelte(),
    mkcert(),
    removeDevServiceWorker,
    isolation,
    voiceLog,
    VitePWA({
      registerType: 'autoUpdate',
      // only the natural voice needs them, which few devices use and which keeps them itself
      workbox: {
        globIgnores: ['**/*.{wasm,mjs,wav}'],
        runtimeCaching: [
          {
            // Changes nothing but who asks. Safari forgets the header `Range` at the redirect of Hugging Face
            // if a service worker leaves the request to it: https://github.com/WebKit/WebKit/pull/86348
            urlPattern: /^https:\/\/huggingface\.co\//,
            handler: 'NetworkOnly',
          },
        ],
      },
      manifest: {
        name: 'Cipai',
        short_name: 'Cipai',
        description: 'Chinese dictionary and flashcards',
        // Matches the header (gray-950).
        theme_color: '#030712',
        background_color: '#030712',
        icons: [192, 512].map((size) => ({
          src: `/web-app-manifest-${size}x${size}.png`,
          sizes: `${size}x${size}`,
          type: 'image/png',
          purpose: 'maskable' as const,
        })),
      },
    }),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  build: {
    outDir: 'dist/ui',
  },
  server: {
    watch: {
      // otherwise a file read while it is being saved is served empty
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 },
    },
    proxy: {
      '/api': {
        target: `http://localhost:${env.PORT}`,
        changeOrigin: true,
      },
    },
  },
  assetsInclude: ['**/*.ogg'],
})
