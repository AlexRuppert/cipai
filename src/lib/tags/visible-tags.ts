interface TagRow {
  chipWidths: number[]
  availableWidth: number
  gap: number
  /** Width of the "+n" chip, which is shown only when tags are hidden. */
  overflowWidth: number
  /** Width of the edit button, or 0 without one. */
  controlWidth: number
}

/** How many tags, from the first, fit in one row next to the other elements. */
export function countVisibleTags(row: TagRow): number {
  const widthOf = (widths: number[]) =>
    widths.reduce((sum, width) => sum + width, 0) +
    Math.max(0, widths.length - 1) * row.gap
  const controls = row.controlWidth > 0 ? [row.controlWidth] : []

  if (widthOf([...row.chipWidths, ...controls]) <= row.availableWidth) {
    return row.chipWidths.length
  }

  const firstHidden = row.chipWidths.findIndex(
    (_, index) =>
      widthOf([
        ...row.chipWidths.slice(0, index + 1),
        row.overflowWidth,
        ...controls,
      ]) > row.availableWidth,
  )
  return firstHidden === -1 ? row.chipWidths.length : firstHidden
}
