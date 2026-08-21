import {
  characterComponentsTable,
  CharacterComponentTypeEnum,
  charactersTable,
} from '@/server/db/schema'
import { createInsertSchema, createSelectSchema } from 'drizzle-typebox'
import { t, type Static } from 'elysia'

const characterComponentRow = {
  create: createInsertSchema(characterComponentsTable),
  select: createSelectSchema(characterComponentsTable),
} as const

export const CharacterComponentDto = {
  row: characterComponentRow,
  input: {
    post: t.Intersect([
      t.Omit(characterComponentRow.create, ['id', 'key', 'notes']),
      t.Object({
        type: t.UnionEnum(CharacterComponentTypeEnum),
        notes: t.Optional(characterComponentRow.create.properties.notes),
      }),
    ]),
  },

  output: {
    get: t.Intersect([
      characterComponentRow.select,
      t.Object({
        type: t.UnionEnum(CharacterComponentTypeEnum),
      }),
    ]),
  },
}

export namespace CharacterComponentDto {
  export namespace Row {
    export type Create = Static<typeof CharacterComponentDto.row.create>
    export type Select = Static<typeof CharacterComponentDto.row.select>
  }
  export namespace Input {
    export type Post = Static<typeof CharacterComponentDto.input.post>
  }
  export namespace Output {
    export type Get = Static<typeof CharacterComponentDto.output.get>
  }
}
const characterRow = {
  create: createInsertSchema(charactersTable),
  select: createSelectSchema(charactersTable),
} as const

export const CharacterDto = {
  row: characterRow,
  input: {
    post: t.Intersect([
      t.Omit(characterRow.create, ['id', 'key']),
      t.Object({
        components: t.Array(CharacterComponentDto.input.post),
      }),
    ]),
    query: t.Object({
      char: t.Optional(t.String()),
      pinyin: t.Optional(t.String()),
    }),
  },
  output: {
    get: t.Intersect([
      characterRow.select,
      t.Object({
        components: t.Array(CharacterComponentDto.output.get),
      }),
    ]),
  },
} as const

export namespace CharacterDto {
  export namespace Row {
    export type Create = Static<typeof CharacterDto.row.create>
    export type Select = Static<typeof CharacterDto.row.select>
  }
  export namespace Input {
    export type Post = Static<typeof CharacterDto.input.post>
    export type Query = Static<typeof CharacterDto.input.query>
  }
  export namespace Output {
    export type Get = Static<typeof CharacterDto.output.get>
  }
}
