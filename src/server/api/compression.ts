import { readFileSync } from 'node:fs'
import type { BunFile } from 'bun'
import { Elysia } from 'elysia'

/** Smaller bodies fit in one packet anyway. */
const MIN_BYTES = 1024

/** The files of the built UI, which do not change while the server runs. */
const packedFiles = new Map<string, Uint8Array<ArrayBuffer>>()

function packFile(name: string) {
  // not `file.bytes()`: on Windows, it sometimes never ends for a new file
  const packed =
    packedFiles.get(name) ?? Bun.gzipSync(readFileSync(name), { level: 9 })
  packedFiles.set(name, packed)
  return packed
}

const isPackable = (value: unknown): value is BunFile =>
  value instanceof Blob &&
  'name' in value &&
  /^text\/|javascript|json|svg|wasm/.test(value.type)

/**
 * Sends large JSON responses and the files of the UI with gzip. In the server, not left
 * to the host, so development behaves like production.
 */
export const compression = new Elysia({ name: 'compression' }).mapResponse(
  { as: 'global' },
  ({ responseValue, request, set }) => {
    // `status(...)` results and ready responses are left to Elysia
    const isData =
      Array.isArray(responseValue) ||
      Object.getPrototypeOf(responseValue ?? 0) === Object.prototype
    const isFile = isPackable(responseValue)
    if (!isData && !isFile) return
    if (!request.headers.get('accept-encoding')?.includes('gzip')) return
    const json = isFile ? '' : JSON.stringify(responseValue)
    if ((isFile ? responseValue.size : json.length) < MIN_BYTES) return

    set.headers['content-encoding'] = 'gzip'
    set.headers['vary'] = 'accept-encoding'
    return new Response(
      isFile ? packFile(responseValue.name!) : Bun.gzipSync(json),
      {
        headers: {
          'content-type': isFile ? responseValue.type : 'application/json',
        },
      },
    )
  },
)
