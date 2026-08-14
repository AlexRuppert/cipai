import { toaster } from '@/components/Toaster.svelte'
import { push } from 'svelte-spa-router'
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

export type QueryObject = Record<
  string,
  | string
  | number
  | boolean
  | null
  | undefined
  | Array<string | number | boolean | null | undefined>
>

export function parseQueryString(querystring = ''): URLSearchParams {
  return new URLSearchParams(
    querystring.startsWith('?') ? querystring.slice(1) : querystring,
  )
}

export function encodeQueryParams(input: QueryObject = {}): URLSearchParams {
  const params = new URLSearchParams()

  for (const [key, value] of Object.entries(input)) {
    if (value == null) continue

    const values = Array.isArray(value) ? value : [value]

    for (const item of values) {
      if (item == null) continue
      params.append(key, String(item))
    }
  }

  return params
}

export function decodeQueryParams<T extends Record<string, string | string[]>>(
  querystring = '',
): T {
  const params = parseQueryString(querystring)
  const decoded: Record<string, string | string[]> = {}

  for (const [key, value] of params.entries()) {
    const existing = decoded[key]

    if (existing === undefined) {
      decoded[key] = value
      continue
    }

    if (Array.isArray(existing)) {
      existing.push(value)
      continue
    }

    decoded[key] = [existing, value]
  }

  return decoded as T
}

export function pushWithQueryParams(path: string, input: QueryObject = {}) {
  const [basePath, existingQuery = ''] = path.split('?')
  const params = parseQueryString(existingQuery)
  const incoming = encodeQueryParams(input)

  incoming.forEach((value, key) => {
    if (value === '') return
    params.set(key, value)
  })

  const querystring = params.toString()
  const nextPath = querystring ? `${basePath}?${querystring}` : basePath

  push(nextPath)
}
