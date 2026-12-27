/** Which tile is in each place, by its number; null for an empty one. */
export type Places = (number | null)[]

/** Without the tile, whose place becomes empty. */
export const takeOut = (places: Places, tile: number): Places =>
  places.map((other) => (other === tile ? null : other))

/**
 * Puts a tile into a place, also one from another place. The tiles there move over toward the nearest
 * empty place. Without one, the tile that was there leaves the sentence.
 */
export function putInto(places: Places, tile: number, target: number): Places {
  const from = places.indexOf(tile)
  const result = takeOut(places, tile)
  const distance = (place: number) => Math.abs(place - target)
  const empty = result
    .flatMap((other, place) => (other === null ? [place] : []))
    // of two as near, the one the tile came from
    .toSorted(
      (a, b) =>
        distance(a) - distance(b) || Number(b === from) - Number(a === from),
    )[0]
  if (empty !== undefined) {
    result.splice(empty, 1)
    result.splice(target, 0, tile)
  } else result[target] = tile
  return result
}

/** Which parts are out of place: the fewest that must move to get the right order. */
export function misplaced(
  placed: readonly string[],
  right: readonly string[],
): boolean[] {
  // the parts of the longest common order, from each pair of places on
  const kept = Array.from({ length: placed.length + 1 }, () =>
    Array<number>(right.length + 1).fill(0),
  )
  for (let i = placed.length - 1; i >= 0; i--)
    for (let j = right.length - 1; j >= 0; j--)
      kept[i]![j] =
        placed[i] === right[j]
          ? kept[i + 1]![j + 1]! + 1
          : Math.max(kept[i + 1]![j]!, kept[i]![j + 1]!)
  let j = 0
  return placed.map((part, i) => {
    while (
      j < right.length &&
      part !== right[j] &&
      kept[i]![j + 1] === kept[i]![j]
    )
      j++
    if (part !== right[j]) return true
    j++
    return false
  })
}
