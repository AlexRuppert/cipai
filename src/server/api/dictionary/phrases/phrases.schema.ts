import { oneOf } from '@/server/api/schema'
import {
  phrasesTable,
  phrasesToSegmentsTable,
  SegmentsTypeEnum,
} from '@/server/db/schema'
import { createInsertSchema, createSelectSchema } from 'drizzle-typebox'
import { t, type Static } from 'elysia'

const phraseRemovedProperties = [
  'definitions',
  'exampleCharText',
  'examplePinyinText',
  'exampleTranslation',
  'pinyinTextNoTones',
  // maintained by the server only
  'isRetired',
  'isCorrected',
] as const
const phraseExample = t.Object({
  charText: t.String(),
  pinyinText: t.String(),
  translation: t.String(),
})
const phraseInputProperties = t.Object({
  charText: t.String({ minLength: 1 }),
})
const phraseRedefinedProperties = t.Object({
  definitions: t.Array(t.String()),
  example: t.Optional(phraseExample),
})

const phraseRowCreate = createInsertSchema(phrasesTable)

const phraseRow = {
  create: t.Omit(phraseRowCreate, ['id']),
  select: createSelectSchema(phrasesTable),
} as const

const phraseInputPostNoSegments = t.Intersect([
  t.Omit(phraseRow.create, [...phraseRemovedProperties, 'type', 'key']),
  phraseRedefinedProperties,
  phraseInputProperties,
])

const phraseOutputGetNoSegments = t.Composite([
  t.Omit(phraseRow.select, [...phraseRemovedProperties]),
  t.Partial(phraseRedefinedProperties),
])

const segmentInputPost = t.Intersect([
  phraseInputPostNoSegments,
  t.Object({
    order: t.Number(),
    pos: oneOf(SegmentsTypeEnum),
  }),
])

const segmentOutputGet = t.Composite([
  phraseOutputGetNoSegments,
  t.Object({
    order: t.Number(),
    pos: oneOf(SegmentsTypeEnum),
  }),
])

/** Given fields replace the old ones; `null` removes them. */
const correction = t.Object({
  definitions: t.Optional(t.Array(t.String())),
  example: t.Optional(t.Union([phraseExample, t.Null()])),
  measureWord: t.Optional(t.Union([t.String(), t.Null()])),
})

export const PhraseDto = {
  row: phraseRow,
  input: {
    post: t.Intersect([
      phraseInputPostNoSegments,
      t.Object({
        segments: t.Optional(t.Array(segmentInputPost)),
      }),
    ]),
    correction,
    /** `from` is what the user saw, to notice if somebody else was faster. */
    correctionRequest: t.Object({
      key: t.String(),
      from: t.Required(correction),
      changes: correction,
    }),
    query: t.Object({
      charText: t.Optional(t.String()),
      pinyinText: t.Optional(t.String()),
    }),
  },

  output: {
    get: t.Composite([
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
    export type Select = Static<typeof PhraseDto.row.select>
  }
  export namespace Input {
    export type Post = Static<typeof PhraseDto.input.post>
    export type Correction = Static<typeof PhraseDto.input.correction>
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
    get: t.Composite([
      PhraseToSegmentsRow.create,
      t.Object({
        pos: oneOf(SegmentsTypeEnum),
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
