import { toaster } from '@/components/Toaster.svelte'
export function errorHandler<T>(
  defaultValue: T,
  data: any,
  error?: { status: number; value?: any } | null,
): T {
  if (error) {
    let title = 'Error'
    let description = `Error ${error.status}: ${error.value || 'Unknown error'}`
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
