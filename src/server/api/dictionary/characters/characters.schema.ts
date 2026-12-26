import { characterComponentsTable, charactersTable } from '@/server/db/schema'
import { FAMILY_LIMITS } from '@/lib/characters/word-family'
import { MAX_AID_LENGTH } from '@/lib/dictionary/memory-aid'
import { createInsertSchema, createSelectSchema } from 'drizzle-typebox'
import { t, type Static } from 'elysia'

const characterComponentRow = {
  create: createInsertSchema(characterComponentsTable),
  select: createSelectSchema(characterComponentsTable),
} as const

export const CharacterComponentDto = {
  row: characterComponentRow,
  input: {
    post: t.Omit(characterComponentRow.create, ['id']),
  },

  output: {
    get: characterComponentRow.select,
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
const wordFamily = t.Nullable(
  t.Object({
    meaning: t.String({ minLength: 1, maxLength: FAMILY_LIMITS.text }),
    words: t.Array(
      t.Object({
        charText: t.String({ minLength: 1, maxLength: FAMILY_LIMITS.word }),
        pinyinText: t.String({ minLength: 1, maxLength: FAMILY_LIMITS.pinyin }),
        literal: t.String({ minLength: 1, maxLength: FAMILY_LIMITS.text }),
      }),
      { minItems: FAMILY_LIMITS.minWords, maxItems: FAMILY_LIMITS.maxWords },
    ),
  }),
)

const characterRow = {
  create: createInsertSchema(charactersTable, {
    wordFamily: t.Optional(wordFamily),
  }),
  select: createSelectSchema(charactersTable, { wordFamily }),
} as const

const characterDecompositionNode = t.Recursive((Self) =>
  t.Object({
    char: t.String(),
    pinyin: t.String(),
    definition: t.String(),
    children: t.Array(Self),
  }),
)

export const CharacterDto = {
  row: characterRow,
  input: {
    post: t.Omit(characterRow.create, ['id', 'key', 'memoryAid', 'wordFamily']),
    query: t.Object({
      char: t.Optional(t.String()),
      pinyin: t.Optional(t.String()),
    }),
    /** `null` deletes it. */
    wordFamily: t.Object({ key: t.String(), wordFamily }),
    /** `null` deletes it. */
    memoryAid: t.Object({
      key: t.String(),
      memoryAid: t.Nullable(
        t.String({ minLength: 1, maxLength: MAX_AID_LENGTH }),
      ),
    }),
  },
  output: {
    wordFamily: t.Object({ wordFamily }),
    memoryAid: t.Object({ memoryAid: t.Nullable(t.String()) }),
    get: t.Composite([
      characterRow.select,
      t.Object({
        decompositionTree: t.Optional(characterDecompositionNode),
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
    export type DecompositionNode = Static<typeof characterDecompositionNode>
  }
}
