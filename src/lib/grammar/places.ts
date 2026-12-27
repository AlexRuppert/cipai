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
