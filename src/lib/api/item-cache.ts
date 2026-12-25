const CACHE_NAME = 'api-cache-v4' // bump when the shape of cached values changes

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

/**
 * Look up many keys at once and return all matching items as a flat list.
 * Only keys missing from the cache are fetched.
 *
 * The server may answer in any order, omit unknown keys, or return several items
 * for one key, so items are assigned with `matches`, never by position.
 * Keys without a match are not cached: the entry may be created at any time.
 */
export async function cachedBatch<V>(
  prefix: string,
  ttl: number,
  keys: string[],
  fetcher: (missing: string[]) => Promise<V[]>,
  matches: (item: V, key: string) => boolean,
): Promise<V[]> {
  const uniqueKeys = [...new Set(keys)]
  const itemsByKey = new Map<string, V[]>()

  await Promise.all(
    uniqueKeys.map(async (key) => {
      const items = await read<V[]>(`${prefix}/${key}`)
      if (items !== undefined) itemsByKey.set(key, items)
    }),
  )

  const missing = uniqueKeys.filter((key) => !itemsByKey.has(key))
  if (missing.length > 0) {
    const fetched = await fetcher(missing)
    await Promise.all(
      missing.map(async (key) => {
        const items = fetched.filter((item) => matches(item, key))
        if (items.length === 0) return
        itemsByKey.set(key, items)
        await write(`${prefix}/${key}`, items, ttl)
      }),
    )
  }

  return uniqueKeys.flatMap((key) => itemsByKey.get(key) ?? [])
}

/** For an item that was changed, so that the old one is not shown again. */
export async function forgetCached(prefix: string, key: string) {
  const cache = await caches.open(CACHE_NAME)
  await cache.delete(toUrl(`${prefix}/${key}`))
}

export async function clearCache() {
  await caches.delete(CACHE_NAME)
}
