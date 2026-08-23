import { paginationQuery } from '@/server/api/schema'
import {
  flashcardsTable,
  flashcardsToTagsTable,
  phrasesTable,
  tagsTable,
} from '@/server/db/schema'
import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { t, type Static } from 'elysia'
import { PhraseDto } from '../dictionary/phrases/phrases.schema'
import { TagDto } from '../tags/tags.schema'
import { FlashcardDirectionsDto } from '../fsrs/fsrs.schema'
import type { Debug } from '@/server/db/query-types'

const flashcardRow = {
  create: createInsertSchema(flashcardsTable),
  update: createUpdateSchema(flashcardsTable),
  select: createSelectSchema(flashcardsTable),
} as const

export const FlashcardDto = {
  row: flashcardRow,

  input: {
    post: t.Object({
      phraseKey: t.String(),
      tagNames: t.Optional(t.Array(t.String())),
    }),
    put: t.Object({
      tagNames: t.Array(t.String()),
    }),
    tags: t.Object({
      tagIds: t.Array(t.Number()),
    }),
    query: t.Object({
      phraseQuery: t.Optional(t.String()),
      tagNames: t.Optional(t.Array(t.String())),
    }),
  },
  output: {
    get: t.Intersect([
      t.Omit(flashcardRow.select, ['userId', 'phraseId']),
      t.Object({
        phrase: PhraseDto.output.get,
        tags: t.Array(TagDto.output.get),
        directions: t.Array(FlashcardDirectionsDto.output.get),
      }),
    ]),
  },
} as const
export namespace FlashcardDto {
  export namespace Row {
    export type Create = Static<typeof FlashcardDto.row.create>
    export type Update = Static<typeof FlashcardDto.row.update>
    export type Select = Static<typeof FlashcardDto.row.select>
  }
  export namespace Input {
    export type Post = Static<typeof FlashcardDto.input.post>
    export type Put = Static<typeof FlashcardDto.input.put>
    export type Tags = Static<typeof FlashcardDto.input.tags>
    export type Query = Static<typeof FlashcardDto.input.query>
  }

  export namespace Output {
    export type Get = Static<typeof FlashcardDto.output.get>
  }
}

export const FlashcardToTagDto = {
  row: {
    create: createInsertSchema(flashcardsToTagsTable),
  },
}

export namespace FlashcardToTagDto {
  export namespace Row {
    export type Create = Static<typeof FlashcardToTagDto.row.create>
  }
}
