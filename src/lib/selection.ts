/** What is selected of a list, by id. Never changed in place, so that it can be state. */
export type Selected = ReadonlySet<number>

export function toggleSelected(selected: Selected, id: number): Selected {
  const next = new Set(selected)
  if (!next.delete(id)) next.add(id)
  return next
}

/** Selects everything shown, or nothing of it if all of it is selected. The rest stays. */
export function toggleAll(selected: Selected, shown: number[]): Selected {
  const next = new Set(selected)
  const isAll = hasAll(selected, shown)
  for (const id of shown)
    if (isAll) next.delete(id)
    else next.add(id)
  return next
}

export const hasAll = (selected: Selected, shown: number[]) =>
  shown.length > 0 && shown.every((id) => selected.has(id))

/** How many are selected but not among those shown, for example after another search. */
export function countHidden(selected: Selected, shown: number[]): number {
  const visible = new Set(shown)
  return [...selected].filter((id) => !visible.has(id)).length
}

export type Share = 'all' | 'some' | 'none'

/** How many of the selected words have something, such as a tag. */
export const shareOf = (words: number, total: number): Share =>
  !words ? 'none' : words < total ? 'some' : 'all'
