import { toaster } from '@/components/Toaster.svelte'

/** Finds the readable part of a plain-text, validation or `{ error }` response. */
function describeErrorValue(value: unknown): string {
  if (typeof value === 'string' && value) return value
  if (typeof value === 'object' && value !== null) {
    for (const key of ['error', 'summary', 'message'] as const) {
      const text = (value as Record<string, unknown>)[key]
      if (typeof text === 'string' && text) return text
    }
  }
  return 'Unknown error'
}

/** With an id, a message replaces the same one instead of being shown several times. */
function describe({ status, value }: { status: unknown; value?: unknown }) {
  if (value instanceof Error) {
    return {
      id: 'offline',
      title: 'No connection',
      description: 'The server could not be reached.',
    }
  }
  if (status === 401) {
    return {
      id: 'signed-out',
      title: 'Signed out',
      description: 'Sign in again to continue.',
      action: {
        label: 'Sign in',
        onClick: () => (window.location.hash = '#/login'),
      },
    }
  }
  return {
    title: 'Error',
    description: `Error ${status}: ${describeErrorValue(value)}`,
  }
}

export function errorHandler<T>(
  defaultValue: T,
  data: T | null | undefined,
  error?: { status: unknown; value?: unknown } | null,
): T {
  if (error) {
    toaster.error(describe(error))
    return defaultValue
  }
  if (data === undefined || data === null) {
    return defaultValue
  }
  return data
}
