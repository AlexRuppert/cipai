export const MAX_RECENT_SEARCHES = 10

/** The newest first, each query once whatever its capitals. */
export function addRecentSearch(recent: string[], query: string): string[] {
  const added = query.trim()
  if (!added) return recent
  const others = recent.filter(
    (item) => item.toLowerCase() !== added.toLowerCase(),
  )
  return [added, ...others].slice(0, MAX_RECENT_SEARCHES)
}

/** Whatever was stored, only usable queries come back. */
export function parseRecentSearches(stored: string | null): string[] {
  if (!stored) return []
  try {
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is string => typeof item === 'string' && !!item)
      .slice(0, MAX_RECENT_SEARCHES)
  } catch {
    return []
  }
}
