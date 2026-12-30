import { LIST_ROW, openPopup } from './shortcuts'

interface Row {
  top: number
  bottom: number
}

/**
 * Which row an arrow leads to: the one after or before the current row, or the first one on the screen
 * if there is none or it was scrolled away. Undefined at both ends.
 */
export function rowToReach(
  rows: Row[],
  view: Row,
  current: number,
  step: 1 | -1,
): number | undefined {
  const here = rows[current]
  if (here && here.bottom > view.top && here.top < view.bottom)
    return rows[current + step] && current + step
  // a row of which only the end is left does not count, unless nothing else is there
  const whole = rows.findIndex(({ top }) => top >= view.top - 1)
  const first =
    whole >= 0 && rows[whole]!.top < view.bottom
      ? whole
      : rows.findIndex(({ bottom }) => bottom > view.top)
  return first < 0 ? undefined : first
}

/** Moves the focus to the next or previous row of the virtual list on the screen. */
export function moveInList(step: 1 | -1, isFast: boolean): boolean {
  const list = [
    ...(openPopup() ?? document).querySelectorAll('[data-svl-viewport]'),
  ].find((element) => element.checkVisibility())
  if (!list) return false
  const rows = [...list.querySelectorAll<HTMLElement>(LIST_ROW)].sort(
    (a, b) => Number(a.dataset.originalIndex) - Number(b.dataset.originalIndex),
  )
  const view = list.getBoundingClientRect()
  const current = rows.findIndex((row) => row.contains(document.activeElement))
  const next = rowToReach(
    rows.map((row) => row.getBoundingClientRect()),
    view,
    current,
    step,
  )
  const row = next === undefined ? undefined : rows[next]
  if (!row) return current >= 0
  row.tabIndex = -1
  row.focus({ preventScroll: true })
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const isTall = row.offsetHeight > view.height
  row.scrollIntoView({
    block: isTall ? 'start' : 'nearest',
    behavior: isFast || isCalm ? 'instant' : 'smooth',
  })
  return true
}
