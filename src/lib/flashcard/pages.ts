export const PAGE_SIZE = 500

/** More than fit on a screen. */
export const FIRST_SIZE = 10

type Page<T> = {
  items: T[]
  total: number
  /** How many of all cards are due, if the server counted them. */
  due?: number
  /** How many words of the whole library are excluded from review. */
  excluded?: number
}

/** Tells for one card whether each of the numbers includes it. */
type Counted<T> = Record<'due' | 'excluded', (card: T) => boolean>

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

/**
 * Replaces a card, or removes it for null, and corrects the numbers. The total must fit the
 * server for the next offset.
 */
export function applyChange<T extends { id: number }>(
  list: Page<T>,
  id: number,
  updated: T | null,
  isCounted: Counted<T>,
): Page<T> {
  const old = list.items.find((item) => item.id === id)
  if (!old) return list
  const result: Page<T> = {
    ...list,
    items: updated
      ? list.items.map((item) => (item === old ? updated : item))
      : list.items.filter((item) => item !== old),
    total: list.total - (updated ? 0 : 1),
  }
  for (const name of ['due', 'excluded'] as const) {
    const count = list[name]
    if (count === undefined) continue
    const counts = isCounted[name]
    const change = Number(!!updated && counts(updated)) - Number(counts(old))
    result[name] = Math.max(0, count + change)
  }
  return result
}

/** Repeats changes that a page requested before them lacks. */
export function applyChanges<T extends { id: number }>(
  list: Page<T>,
  changes: ReadonlyMap<number, T | null>,
  isCounted: Counted<T>,
): Page<T> {
  let result = list
  for (const [id, updated] of changes) {
    result = applyChange(result, id, updated, isCounted)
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
