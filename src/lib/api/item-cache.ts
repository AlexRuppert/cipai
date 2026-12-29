/** By key, until the app is closed. A set value replaces the old one, so there is one for each key. */
const cache = new Map<string, { value: unknown; expires: number }>()

function read<T>(key: string): T | undefined {
  const entry = cache.get(key)
  if (!entry) return undefined
  if (entry.expires >= Date.now()) return entry.value as T
  cache.delete(key)
  return undefined
}

/**
 * Look up many keys at once and return all matching items as a flat list.
 * Only keys missing from the cache are fetched.
 *
 * The server may answer in any order, omit unknown keys, or return several items
 * for one key, so items are assigned with `matches`, never by position.
 * Keys without a match are not cached: the entry may be created at any time.
 * Null if `fetcher` returns it, because the request failed.
 */
export async function cachedBatch<V>(
  prefix: string,
  ttl: number,
  keys: string[],
  fetcher: (missing: string[]) => Promise<V[] | null>,
  matches: (item: V, key: string) => boolean,
): Promise<V[] | null> {
  const uniqueKeys = [...new Set(keys)]
  const itemsByKey = new Map<string, V[]>()

  for (const key of uniqueKeys) {
    const items = read<V[]>(`${prefix}/${key}`)
    if (items !== undefined) itemsByKey.set(key, items)
  }

  const missing = uniqueKeys.filter((key) => !itemsByKey.has(key))
  if (missing.length > 0) {
    const fetched = await fetcher(missing)
    if (!fetched) return null
    const expires = Date.now() + ttl
    for (const key of missing) {
      const items = fetched.filter((item) => matches(item, key))
      if (items.length === 0) continue
      itemsByKey.set(key, items)
      cache.set(`${prefix}/${key}`, { value: items, expires })
    }
  }

  return uniqueKeys.flatMap((key) => itemsByKey.get(key) ?? [])
}

/** For an item that was changed, so that the old one is not shown again. */
export const forgetCached = (prefix: string, key: string) =>
  void cache.delete(`${prefix}/${key}`)
