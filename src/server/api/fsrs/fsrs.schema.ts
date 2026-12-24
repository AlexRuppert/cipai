import { CardDirectionEnum, flashcardDirectionsTable } from '@/server/db/schema'
import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { oneOf } from '../schema'
import { t, type Static } from 'elysia'

const row = {
  create: createInsertSchema(flashcardDirectionsTable),
  update: createUpdateSchema(flashcardDirectionsTable),
  select: createSelectSchema(flashcardDirectionsTable),
} as const

const review = t.Object({
  direction: oneOf(CardDirectionEnum),
  // `hard` is deliberately not offered
  rating: oneOf(['again', 'good', 'easy']),
  /**
   * The direction's `reps` when the user saw it. If it has changed, the answer was
   * already saved, here or on another device, and must not count twice.
   */
  reps: t.Integer({ minimum: 0 }),
  /**
   * The same for its `lastReview`: after a reset or undo on another device, `reps` can
   * reach the same number again. Older versions of the app do not send it.
   */
  lastReview: t.Optional(t.Nullable(t.Date())),
})

const dto = {
  row,

  input: {
    review,
    /** An answer to take back, with the direction's `reps` and `lastReview` after it. */
    undo: t.Omit(review, ['rating']),
  },
  output: {
    get: t.Composite([
      t.Omit(row.select, ['flashcardId', 'revokedAt']),
      t.Object({
        /** Days until the next review after each rating; only sent for reviews. */
        intervals: t.Optional(
          t.Object({ again: t.Number(), good: t.Number(), easy: t.Number() }),
        ),
      }),
    ]),
  },
} as const
export const FlashcardDirectionsDto = dto
export namespace FlashcardDirectionsDto {
  export namespace Row {
    export type Create = Static<typeof dto.row.create>
    export type Update = Static<typeof dto.row.update>
    export type Select = Static<typeof dto.row.select>
  }

  export namespace Input {
    export type Review = Static<typeof dto.input.review>
    export type Undo = Static<typeof dto.input.undo>
  }

  export namespace Output {
    export type Get = Static<typeof dto.output.get>
  }
}
