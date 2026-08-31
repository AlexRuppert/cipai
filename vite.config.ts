import { defineConfig, loadEnv } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { analyzer } from 'vite-bundle-analyzer'
import tailwindcss from '@tailwindcss/vite'
import importGraph from 'vite-plugin-import-graph'
//import tsconfigPaths from 'vite-tsconfig-paths'

const env = loadEnv(process.env.NODE_ENV!, process.cwd(), '')

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    svelte(),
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
})
