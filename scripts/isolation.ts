// The headers that the server sends for an isolated page (src/server/app.ts), for the servers of Vite.
import type { Connect, Plugin } from 'vite'

const addHeaders: Connect.NextHandleFunction = (_, response, next) => {
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
  next()
}

/** Not `server.headers`: Safari wants them on all scripts of a worker, and Vite's own do not get those. */
export const isolation: Plugin = {
  name: 'isolation',
  configureServer: ({ middlewares }) => void middlewares.use(addHeaders),
  configurePreviewServer: ({ middlewares }) => void middlewares.use(addHeaders),
}
