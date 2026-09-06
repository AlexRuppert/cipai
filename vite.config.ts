import { defineConfig, loadEnv } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { analyzer } from 'vite-bundle-analyzer'
import tailwindcss from '@tailwindcss/vite'
import importGraph from 'vite-plugin-import-graph'
import mkcert from 'vite-plugin-mkcert'
import { VitePWA } from 'vite-plugin-pwa'

//import tsconfigPaths from 'vite-tsconfig-paths'

const env = loadEnv(process.env.NODE_ENV!, process.cwd(), '')

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    svelte(),
    mkcert(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true,
      },
    }),
    /*analyzer(),
    importGraph({
      filename: 'import-graph.json',
      absoluteModuleIds: false,
      usePrefix: false,
    }),*/
  ],
  resolve: {
    tsconfigPaths: true,
  },
  build: {
    outDir: 'dist/ui',
  },
  server: {
    proxy: {
      '/api': {
        target: `http://localhost:${env.PORT}`,
        changeOrigin: true,
      },
    },
  },
  assetsInclude: ['**/*.ogg'],
})
