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
export function readPlace(parent: Element): RowPlace | null {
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
export function alignRow(parent: Element, { index, inset }: RowPlace) {
  const viewport = viewportOf(parent)
  const row = viewport?.querySelector(`[data-original-index="${index}"]`)
  if (viewport && row)
    viewport.scrollTop += topOf(row) - topOf(viewport) + inset
}
