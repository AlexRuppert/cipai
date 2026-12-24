import { defineConfig, loadEnv } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import mkcert from 'vite-plugin-mkcert'
import { VitePWA } from 'vite-plugin-pwa'

const env = loadEnv(process.env.NODE_ENV!, process.cwd(), '')

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    svelte(),
    mkcert(),
    VitePWA({
      registerType: 'autoUpdate',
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
      // the app itself answers all other addresses, also without a connection
      workbox: { navigateFallbackDenylist: [/\.txt$/] },
      devOptions: {
        enabled: true,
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
