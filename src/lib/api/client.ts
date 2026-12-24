import type { App } from '@/server/app'
import { treaty } from '@elysia/eden'

/** Also ends a request that hangs because the phone lost its connection. */
const TIMEOUT_MS = 30_000

/** How the server writes a `Date`. */
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/

const isJson = (response: Response) =>
  !!response.headers.get('content-type')?.startsWith('application/json')

/**
 * Reads the whole answer, so that one that breaks off or is unreadable is reported like a
 * missing connection. Eden would throw instead, which no caller expects.
 */
async function fetchAll(input: string | URL | Request, init?: RequestInit) {
  const response = await fetch(input, {
    ...init,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const text = await response.text()
  const type = response.headers.get('content-type') ?? ''
  if (isJson(response)) JSON.parse(text)
  // the login page of a public Wi-Fi, for example
  else if (type.startsWith('text/html')) throw new Error('Not from the server')
  return new Response(text || null, {
    status: response.status,
    headers: { 'content-type': type },
  })
}

/** Eden itself also turns a text like "24/12/2026" into a date, even the name of a tag. */
async function readTimes(response: Response): Promise<unknown> {
  if (!response.ok || !isJson(response)) return undefined
  return JSON.parse(await response.text(), (_, value: unknown) =>
    typeof value === 'string' && TIME.test(value) ? new Date(value) : value,
  )
}

/** Typed client for the server API; use it through the classes in this folder. */
export const client = treaty<App>(window.location.origin, {
  fetcher: fetchAll as typeof fetch,
  onResponse: readTimes,
  parseDate: false,
})
