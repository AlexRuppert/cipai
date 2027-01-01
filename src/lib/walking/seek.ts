/** Where an item is on the bar, from 0 to 1. The first is at its left end and the last at its right one. */
export const shareOf = (index: number, total: number) =>
  total > 1 ? Math.min(1, Math.max(0, index / (total - 1))) : 0

/** The item at this place of the bar; beside the bar, the first or last one. */
export const indexAt = (
  x: number,
  left: number,
  width: number,
  total: number,
) => Math.round(Math.min(1, Math.max(0, (x - left) / width)) * (total - 1))

/** Which part of a text was heard, such as after a jump. The indexes are in any order. */
export function describeHeard(heard: Iterable<number>, total: number): string {
  const indexes = [...heard].toSorted((a, b) => a - b)
  const [first = 0] = indexes
  const last = indexes.at(-1) ?? 0
  if (indexes.length === total)
    return total === 1 ? 'The sentence heard' : `All ${total} sentences heard`
  if (indexes.length === 1) return `Sentence ${first + 1} of ${total} heard`
  return last - first === indexes.length - 1
    ? `Sentences ${first + 1} to ${last + 1} of ${total} heard`
    : `${indexes.length} of ${total} sentences heard`
}
