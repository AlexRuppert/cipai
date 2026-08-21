import { flashcardDirectionsTable } from '@/server/db/schema'
import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { t, type Static } from 'elysia'

const row = {
  create: createInsertSchema(flashcardDirectionsTable),
  update: createUpdateSchema(flashcardDirectionsTable),
  select: createSelectSchema(flashcardDirectionsTable),
} as const

const dto = {
  row,

  input: {},
  output: {
    get: t.Omit(row.select, ['flashcardId']),
  },
} as const
export const FlashcardDirectionsDto = dto
export namespace FlashcardDirectionsDto {
  export namespace Row {
    export type Create = Static<typeof dto.row.create>
    export type Update = Static<typeof dto.row.update>
    export type Select = Static<typeof dto.row.select>
  }

  export namespace Output {
    export type Get = Static<typeof dto.output.get>
  }
}
