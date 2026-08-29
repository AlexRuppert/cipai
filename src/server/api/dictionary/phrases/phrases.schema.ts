import {
  phrasesTable,
  phrasesToSegmentsTable,
  SegmentsTypeEnum,
} from '@/server/db/schema'
import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { t, type Static, type TSchema } from 'elysia'

const phraseRemovedProperties = [
  'definitions',
  'exampleCharText',
  'examplePinyinText',
  'exampleTranslation',
  'pinyinTextNoTones',
] as const
const phraseRedefinedProperties = t.Object({
  definitions: t.Array(t.String()),
  example: t.Optional(
    t.Object({
      charText: t.String(),
      pinyinText: t.String(),
      translation: t.String(),
    }),
  ),
})

function redefinePropsOptional<
  Base extends TSchema,
  RemovedProperties extends readonly (keyof Base)[],
  RedefinedProperties extends TSchema,
>(
  base: Base,
  removedProperties: RemovedProperties,
  redefinedProperties: RedefinedProperties,
) {
  return t.Intersect([
    t.Omit(base, removedProperties),
    t.Partial(redefinedProperties),
  ])
}
const phraseRowCreate = createInsertSchema(phrasesTable)
const phraseRowUpdate = createUpdateSchema(phrasesTable)

const phraseRow = {
  create: t.Omit(phraseRowCreate, ['id']),
  update: t.Omit(phraseRowUpdate, ['id']),
  select: createSelectSchema(phrasesTable),
} as const

const phraseInputPostNoSegments = t.Intersect([
  t.Omit(phraseRow.create, [...phraseRemovedProperties, 'type', 'key']),
  phraseRedefinedProperties,
])

const phraseInputPutNoSegments = t.Intersect([
  t.Omit(phraseRow.update, [...phraseRemovedProperties, 'type', 'key']),
  t.Partial(phraseRedefinedProperties),
])

const phraseOutputGetNoSegments = t.Intersect([
  t.Omit(phraseRow.select, [...phraseRemovedProperties]),
  t.Partial(phraseRedefinedProperties),
])

const segmentInputPost = t.Intersect([
  phraseInputPostNoSegments,
  t.Object({
    order: t.Number(),
    pos: t.UnionEnum(SegmentsTypeEnum),
  }),
])

const segmentOutputGet = t.Intersect([
  phraseOutputGetNoSegments,
  t.Object({
    order: t.Number(),
    pos: t.UnionEnum(SegmentsTypeEnum),
  }),
])

export const PhraseDto = {
  row: phraseRow,
  input: {
    post: t.Intersect([
      phraseInputPostNoSegments,
      t.Object({
        segments: t.Optional(t.Array(segmentInputPost)),
      }),
    ]),
    put: t.Intersect([
      phraseInputPutNoSegments,
      t.Object({
        segments: t.Optional(t.Array(segmentInputPost)),
      }),
    ]),
    query: t.Object({
      charText: t.Optional(t.String()),
      pinyinText: t.Optional(t.String()),
    }),
  },

  output: {
    get: t.Intersect([
      phraseOutputGetNoSegments,
      t.Object({
        segments: t.Array(segmentOutputGet),
        hasFlashcards: t.Optional(t.Boolean({ default: false })),
      }),
    ]),
    getNoSegments: phraseOutputGetNoSegments,
  },
}
export namespace PhraseDto {
  export namespace Row {
    export type Create = Static<typeof PhraseDto.row.create>
    export type Update = Static<typeof PhraseDto.row.update>
    export type Select = Static<typeof PhraseDto.row.select>
  }
  export namespace Input {
    export type Post = Static<typeof PhraseDto.input.post>
    export type Put = Static<typeof PhraseDto.input.put>
    export type Query = Static<typeof PhraseDto.input.query>
  }

  export namespace Output {
    export type Get = Static<typeof PhraseDto.output.get>
    export type GetNoSegments = Static<typeof PhraseDto.output.getNoSegments>
    export type GetSegment = Static<typeof segmentOutputGet>
  }
}

const PhraseToSegmentsRow = {
  create: createInsertSchema(phrasesToSegmentsTable),
}
export const PhraseToSegmentsDto = {
  row: {
    create: PhraseToSegmentsRow.create,
  },
  output: {
    get: t.Intersect([
      PhraseToSegmentsRow.create,
      t.Object({
        pos: t.UnionEnum(SegmentsTypeEnum),
      }),
    ]),
  },
}

export namespace PhraseToSegmentsDto {
  export namespace Row {
    export type Create = Static<typeof PhraseToSegmentsDto.row.create>
  }
  export namespace Output {
    export type Get = Static<typeof PhraseToSegmentsDto.output.get>
  }
}
