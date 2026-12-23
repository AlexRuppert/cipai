import { Elysia } from 'elysia'

// Errors the framework raises for a bad request; their responses are kept.
const REQUEST_ERRORS = new Set<string | number>([
  'NOT_FOUND',
  'VALIDATION',
  'PARSE',
  'INVALID_COOKIE_SIGNATURE',
  'INVALID_FILE_TYPE',
])

/** Logs unexpected errors and hides their details from the client. */
export const errorHandling = new Elysia({ name: 'error-handling' }).onError(
  { as: 'global' },
  ({ code, error, request, status }) => {
    // Numeric codes come from handlers that return or throw `status(...)`.
    if (typeof code === 'number' || REQUEST_ERRORS.has(code)) return

    const { pathname } = new URL(request.url)
    console.error(`${request.method} ${pathname} failed:`, error)
    return status(500, 'Something went wrong on the server.')
  },
)
