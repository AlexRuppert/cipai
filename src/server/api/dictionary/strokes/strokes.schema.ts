import { t, type Static } from 'elysia'

/** How a character is written, in the format of `hanzi-writer`. */
const strokes = t.Object({
  char: t.String(),
  /** The shape of each stroke as an SVG path, in writing order. */
  strokes: t.Array(t.String()),
  /** The points [x, y] along the middle of each stroke, from its start to its end. */
  medians: t.Array(t.Array(t.Array(t.Number()))),
})

export const StrokesDto = {
  input: { char: t.String({ minLength: 1, maxLength: 2 }) },
  /** Null if there is no data for the character. */
  output: t.Object({ character: t.Union([strokes, t.Null()]) }),
} as const

export namespace StrokesDto {
  export type Strokes = Static<typeof strokes>
}
