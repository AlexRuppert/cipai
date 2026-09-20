// cache.ts
const CACHE_NAME = 'api-cache-v1'

type Entry<T> = { v: T; exp: number }

const toUrl = (key: string) =>
  new URL(`/__cache__/${key}`, location.origin).toString()

async function read<T>(key: string): Promise<T | undefined> {
  const cache = await caches.open(CACHE_NAME)
  const res = await cache.match(toUrl(key))
  if (!res) return
  const entry: Entry<T> = await res.json()
  if (entry.exp < Date.now()) {
    await cache.delete(toUrl(key))
    return
  }
  return entry.v
}

async function write<T>(key: string, value: T, ttl: number) {
  const cache = await caches.open(CACHE_NAME)
  const entry: Entry<T> = { v: value, exp: Date.now() + ttl }
  await cache.put(toUrl(key), new Response(JSON.stringify(entry)))
}

/** Cache a single value. */
export async function cached<T>(
  key: string,
  ttl: number,
  fetcher: () => Promise<T>,
): Promise<T> {
  const hit = await read<T>(key)
  if (hit !== undefined) return hit
  const value = await fetcher()
  await write(key, value, ttl)
  return value
}

/**
 * Cache a bag of keyed values. Only fetches the missing keys.
 * `fetcher` receives the missing keys and returns a map of key -> value.
 */
// cache.ts
export async function cachedBatch<K extends string, V>(
  prefix: string,
  ttl: number,
  keys: K[],
  fetcher: (missing: K[]) => Promise<V[]>,
): Promise<Record<K, V>> {
  const unique = [...new Set(keys)]
  const result = {} as Record<K, V>
  const missing: K[] = []

  await Promise.all(
    unique.map(async (k) => {
      const v = await read<V>(`${prefix}/${k}`)
      if (v === undefined) missing.push(k)
      else result[k] = v
    }),
  )

  if (missing.length > 0) {
    const fetched = await fetcher(missing)
    await Promise.all(
      fetched.map((v, i) => write(`${prefix}/${missing[i]}`, v, ttl)),
    )
    missing.forEach((k, i) => (result[k] = fetched[i]))
  }

  return result
}

export async function clearCache() {
  await caches.delete(CACHE_NAME)
}
