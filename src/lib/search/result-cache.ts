/**
 * Keeps the latest results in memory, so that going back or retyping needs no request.
 * A load that fails (null) or that was running during `clear` is not kept.
 */
export function createResultCache<T>({
  size,
  ttl,
  now = Date.now,
}: {
  size: number
  /** In milliseconds. */
  ttl: number
  now?: () => number
}) {
  const entries = new Map<string, { value: T; expires: number }>()
  let generation = 0

  return {
    async get(key: string, load: () => Promise<T | null>): Promise<T | null> {
      const entry = entries.get(key)
      entries.delete(key)
      if (entry && entry.expires > now()) {
        entries.set(key, entry) // the newest is last
        return entry.value
      }
      const started = generation
      const value = await load()
      if (value !== null && started === generation) {
        entries.set(key, { value, expires: now() + ttl })
        const [oldest] = entries.keys()
        if (entries.size > size) entries.delete(oldest)
      }
      return value
    },
    clear() {
      generation++
      entries.clear()
    },
  }
}
