import { Elysia } from 'elysia'

/** Smaller bodies fit in one packet anyway. */
const MIN_BYTES = 1024

/**
 * Sends large JSON responses with gzip. In the server, not left to the host, so
 * development behaves like production.
 */
export const compression = new Elysia({ name: 'compression' }).mapResponse(
  { as: 'global' },
  ({ responseValue, request, set }) => {
    // only data; `status(...)` results and ready responses are left to Elysia
    const isData =
      Array.isArray(responseValue) ||
      Object.getPrototypeOf(responseValue ?? 0) === Object.prototype
    if (!isData) return
    if (!request.headers.get('accept-encoding')?.includes('gzip')) return
    const json = JSON.stringify(responseValue)
    if (json.length < MIN_BYTES) return

    set.headers['content-encoding'] = 'gzip'
    set.headers['vary'] = 'accept-encoding'
    return new Response(Bun.gzipSync(json), {
      headers: { 'content-type': 'application/json' },
    })
  },
)
