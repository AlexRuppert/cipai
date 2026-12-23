/** Tells results of the newest request apart from slower, outdated ones. */
export function createLatest() {
  let latest = 0

  return {
    /** Call before a request; the returned function says if it is still the newest. */
    start() {
      const current = ++latest
      return () => current === latest
    },
  }
}

/**
 * Tracks the query in the URL. Submitting a search also changes the URL, which
 * must not start the same search a second time.
 */
export function createRouteQuery() {
  let last = ''

  return {
    /** Call before putting a submitted query into the URL. */
    record(query: string) {
      last = query
    },
    /** True once for each query that arrives through a link or navigation. */
    isNew(query: unknown): query is string {
      if (typeof query !== 'string' || query === last) return false
      last = query
      return true
    },
  }
}
