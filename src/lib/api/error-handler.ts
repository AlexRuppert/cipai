import { toaster } from '@/components/Toaster.svelte'

export function errorHandler<T>(
  defaultValue: T,
  data: unknown,
  error?: { status: number; value?: unknown } | null,
): T {
  if (error) {
    const title = 'Error'
    const description = `Error ${error.status}: ${error.value || 'Unknown error'}`
    toaster.error({
      title,
      description,
    })
    return defaultValue
  }
  if (data === undefined || data === null) {
    return defaultValue
  }
  return data as T
}
