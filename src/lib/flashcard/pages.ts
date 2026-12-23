export const PAGE_SIZE = 500

/** More than fit on a screen. */
export const FIRST_SIZE = 10

type Page<T> = { items: T[]; total: number }

export const emptyPage = { items: [], total: 0 }

/**
 * Adds the next page. Cards added elsewhere move the later ones back, so the
 * page may repeat some. A page without anything new ends the list.
 */
export function appendPage<T extends { id: number }>(
  list: Page<T>,
  next: Page<T>,
): Page<T> {
  const known = new Set(list.items.map((item) => item.id))
  const added = next.items.filter((item) => !known.has(item.id))
  const items = [...list.items, ...added]
  return { ...list, items, total: added.length ? next.total : items.length }
}

/**
 * Where the next page starts. A changed card stays in the list even if it no longer
 * belongs there, so the server may count one less for each; `appendPage` drops the repeats.
 */
export function nextOffset<T extends { id: number }>(
  list: Page<T>,
  changes: ReadonlyMap<number, T | null>,
): number {
  const kept = list.items.filter((item) => changes.get(item.id)).length
  return list.items.length - kept
}

export function replaceItem<T extends { id: number }>(
  list: Page<T>,
  updated: T,
): Page<T> {
  const items = list.items.map((item) =>
    item.id === updated.id ? updated : item,
  )
  return { ...list, items }
}

/** Also lowers the total, so that the next offset still fits the server. */
export function removeItem<T extends { id: number }>(
  list: Page<T>,
  id: number,
): Page<T> {
  const items = list.items.filter((item) => item.id !== id)
  return {
    ...list,
    items,
    total: list.total - (list.items.length - items.length),
  }
}

/** Repeats changes, null for a removal, that a page requested before them lacks. */
export function applyChanges<T extends { id: number }>(
  list: Page<T>,
  changes: ReadonlyMap<number, T | null>,
): Page<T> {
  let result = list
  for (const [id, updated] of changes) {
    result = updated ? replaceItem(result, updated) : removeItem(result, id)
  }
  return result
}

/**
 * Asks for the first cards and for the whole page at the same time, so that
 * something can be shown early. `show` is not called with the first cards if the
 * page was faster, and a null result, for a failed request, is left out.
 */
export async function loadFirstAndPage<T>(
  load: (limit: number) => Promise<Page<T> | null>,
  show: (page: Page<T>) => void,
) {
  let hasPage = false
  // the small one first, for the server to answer it first
  const first = load(FIRST_SIZE)
  const page = load(PAGE_SIZE)
  await Promise.all([
    first.then((cards) => {
      if (cards && !hasPage) show(cards)
    }),
    page.then((cards) => {
      if (!cards) return
      hasPage = true
      show(cards)
    }),
  ])
}
