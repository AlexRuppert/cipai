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

export function errorHandler<T>(
  defaultValue: T,
  data: T | null | undefined,
  error?: { status: unknown; value?: unknown } | null,
): T {
  if (error) {
    const title = 'Error'
    const description = `Error ${error.status}: ${describeErrorValue(error.value)}`
    toaster.error({
      title,
      description,
    })
    return defaultValue
  }
  if (data === undefined || data === null) {
    return defaultValue
  }
  return data
}
