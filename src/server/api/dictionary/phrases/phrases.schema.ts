import { oneOf } from '@/server/api/schema'
import { sentence, sentenceExplanation } from '@/server/api/sentence.schema'
import {
  phrasesTable,
  phrasesToSegmentsTable,
  SegmentsTypeEnum,
} from '@/server/db/schema'
import { LIMITS } from '@/lib/dictionary/entry-content'
import { EXPLANATION_LIMITS } from '@/lib/dictionary/explanation'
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
  'explanation',
  'exampleExplanation',
] as const
const phraseExample = t.Object({
  charText: t.String(),
  pinyinText: t.String(),
  translation: t.String(),
})
/** Limits for new entries only: older ones may be longer and must stay readable. */
const phraseInputProperties = t.Object({
  charText: t.String({ minLength: 1, maxLength: LIMITS.hanzi }),
  pinyinText: t.String({ maxLength: LIMITS.pinyin }),
  measureWord: t.Optional(
    t.Nullable(t.String({ maxLength: LIMITS.measureWord })),
  ),
  definitions: t.Array(t.String({ maxLength: LIMITS.definition }), {
    maxItems: LIMITS.definitions,
  }),
  example: t.Optional(
    t.Object({
      charText: t.String({ maxLength: LIMITS.sentence }),
      pinyinText: t.String({ maxLength: LIMITS.pinyin }),
      translation: t.String({ maxLength: LIMITS.translation }),
    }),
  ),
})
const phraseRedefinedProperties = t.Object({
  definitions: t.Array(t.String()),
  example: t.Optional(phraseExample),
})

const explanation = t.Object({
  usage: t.String({ minLength: 1, maxLength: EXPLANATION_LIMITS.text }),
  mainMeanings: t.Optional(
    t.Array(t.String({ maxLength: LIMITS.definition }), {
      maxItems: EXPLANATION_LIMITS.mainMeanings,
    }),
  ),
  similar: t.Optional(
    t.Array(
      t.Object({
        charText: t.String({ maxLength: EXPLANATION_LIMITS.word }),
        pinyinText: t.String({ maxLength: EXPLANATION_LIMITS.pinyin }),
        difference: t.String({ maxLength: EXPLANATION_LIMITS.text }),
      }),
      { maxItems: EXPLANATION_LIMITS.similar },
    ),
  ),
})

const exampleExplanation = t.Composite([
  sentenceExplanation,
  t.Object({ sentence: t.String() }),
])

const partsOfSpeech = t.Union([t.Array(oneOf(SegmentsTypeEnum)), t.Null()])

const phraseRowCreate = createInsertSchema(phrasesTable, {
  partsOfSpeech: t.Optional(partsOfSpeech),
  explanation: t.Optional(t.Union([explanation, t.Null()])),
  exampleExplanation: t.Optional(t.Union([exampleExplanation, t.Null()])),
})

const phraseRow = {
  create: t.Omit(phraseRowCreate, ['id']),
  select: createSelectSchema(phrasesTable, {
    partsOfSpeech,
    explanation: t.Union([explanation, t.Null()]),
    exampleExplanation: t.Union([exampleExplanation, t.Null()]),
  }),
} as const

const phraseInputPostNoSegments = t.Intersect([
  t.Omit(phraseRow.create, [
    ...phraseRemovedProperties,
    'type',
    'key',
    'charText',
    'pinyinText',
    'measureWord',
  ]),
  phraseInputProperties,
])

const phraseOutputGetNoSegments = t.Composite([
  t.Omit(phraseRow.select, [...phraseRemovedProperties, 'partsOfSpeech']),
  t.Partial(phraseRedefinedProperties),
  t.Object({
    partsOfSpeech: t.Optional(partsOfSpeech),
    explanation: t.Optional(t.Union([explanation, t.Null()])),
    exampleExplanation: t.Optional(t.Union([exampleExplanation, t.Null()])),
  }),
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
    hasFlashcards: t.Optional(t.Boolean()),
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
        segments: t.Optional(
          t.Array(segmentInputPost, { maxItems: LIMITS.segments }),
        ),
      }),
    ]),
    correction,
    /** `from` is what the user saw, to notice if somebody else was faster. */
    correctionRequest: t.Object({
      key: t.String(),
      from: t.Required(correction),
      changes: correction,
    }),
    /** `null` deletes the explanation, leaving it out keeps it. The rest fills only what the entry lacks. */
    explanationRequest: t.Object({
      key: t.String(),
      explanation: t.Optional(t.Union([explanation, t.Null()])),
      example: t.Optional(phraseExample),
      measureWord: t.Optional(t.String()),
    }),
    /** `sentence` is the example that was explained; `null` deletes the explanation. */
    exampleExplanationRequest: t.Object({
      key: t.String(),
      sentence,
      explanation: t.Nullable(sentenceExplanation),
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
