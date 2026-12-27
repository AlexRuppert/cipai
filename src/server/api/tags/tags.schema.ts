import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { type Static, t } from 'elysia'
import { tagsTable } from '../../db/schema'

const row = {
  create: createInsertSchema(tagsTable),
  update: createUpdateSchema(tagsTable),
  select: createSelectSchema(tagsTable),
} as const

const texts = {
  // something to see, so neither only spaces nor control characters
  name: t.String({ maxLength: 100, pattern: '[^\\s\\x00-\\x1f]' }),
  color: t.Optional(t.String({ format: 'hex-color' })),
  emoji: t.Optional(t.Nullable(t.String({ maxLength: 32 }))),
}

const dto = {
  row,

  input: {
    post: t.Object(texts),
    put: t.Partial(t.Object(texts)),
    /** Tags, new or not, with cards to add them to. */
    assign: t.Object({
      tags: t.Array(
        t.Object({ ...texts, flashcardIds: t.Array(t.Integer()) }),
        { minItems: 1 },
      ),
    }),
    /** Those of `ids` other than `into` are deleted, and their words get that one. */
    merge: t.Object({
      ids: t.Array(t.Integer(), { minItems: 1 }),
      into: t.Integer(),
    }),
    query: t.Object({
      name: t.Optional(t.String()),
    }),
  },
  output: {
    get: t.Omit(row.select, ['userId']),
    merged: t.Object({
      tags: t.Array(
        t.Object({
          name: t.String(),
          color: t.String(),
          emoji: t.Nullable(t.String()),
          flashcardIds: t.Array(t.Integer()),
        }),
      ),
      added: t.Array(t.Integer()),
    }),
  },
} as const
export const TagDto = dto
export type TagPostInput = Static<typeof dto.input.post>
export type TagPutInput = Static<typeof dto.input.put>
export type TagOutput = Static<typeof dto.output.get>

export namespace TagDto {
  export namespace Row {
    export type Create = Static<typeof dto.row.create>
    export type Update = Static<typeof dto.row.update>
    export type Select = Static<typeof dto.row.select>
  }
  export namespace Input {
    export type Post = Static<typeof dto.input.post>
    export type Put = Static<typeof dto.input.put>
    export type Assign = Static<typeof dto.input.assign>
    export type Merge = Static<typeof dto.input.merge>
    export type Query = Static<typeof dto.input.query>
  }

  export namespace Output {
    export type Get = Static<typeof dto.output.get>
    export type Merged = Static<typeof dto.output.merged>
  }
}
