/** Where a virtual list is scrolled to. Pixels alone say little, as the heights of rows are estimated. */
export interface RowPlace {
  /** The first row on the screen. */
  index: number
  /** How much of it is above the edge, in pixels. */
  inset: number
}

const viewportOf = (parent: Element) =>
  parent.querySelector('[data-svl-viewport]')

const topOf = (element: Element) => element.getBoundingClientRect().top

/** Null at the top, where new rows should show. */
function readPlace(parent: Element): RowPlace | null {
  const viewport = viewportOf(parent)
  if (!viewport || viewport.scrollTop <= 1) return null
  const top = topOf(viewport)
  const first = [
    ...viewport.querySelectorAll<HTMLElement>('[data-original-index]'),
  ].find((row) => row.getBoundingClientRect().bottom > top)
  return first
    ? {
        index: Number(first.dataset.originalIndex),
        inset: top - topOf(first),
      }
    : null
}

/** Moves to the exact pixel, once the list has scrolled to the row. */
function alignRow(parent: Element, { index, inset }: RowPlace) {
  const viewport = viewportOf(parent)
  const row = viewport?.querySelector(`[data-original-index="${index}"]`)
  if (viewport && row)
    viewport.scrollTop += topOf(row) - topOf(viewport) + inset
}

const PLACE_INTERVAL_MS = 100
const MAX_RETURN_MS = 500

/**
 * Tells the place while the user scrolls: when the screen is left, its rows are gone already.
 * Returns how to stop it.
 */
export function watchPlace(
  parent: Element,
  onChange: (place: RowPlace | null) => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const handleScroll = () => {
    timer ??= setTimeout(() => {
      timer = undefined
      onChange(readPlace(parent))
    }, PLACE_INTERVAL_MS)
  }
  // scrolling does not bubble
  parent.addEventListener('scroll', handleScroll, { capture: true })
  return () => {
    clearTimeout(timer)
    parent.removeEventListener('scroll', handleScroll, { capture: true })
  }
}

interface ScrollingList {
  scroll: (options: {
    index: number
    smoothScroll: boolean
    shouldThrowOnBounds: boolean
    align: 'top'
  }) => Promise<void>
}

/** Resolves even if the list does not answer, so that rows hidden meanwhile appear. */
export async function returnToPlace(
  list: ScrollingList | undefined,
  parent: Element,
  place: RowPlace,
) {
  const scrolled = list?.scroll({
    index: place.index,
    smoothScroll: false,
    shouldThrowOnBounds: false,
    align: 'top',
  })
  await Promise.race([
    scrolled,
    new Promise((resolve) => setTimeout(resolve, MAX_RETURN_MS)),
  ])
  alignRow(parent, place)
}
