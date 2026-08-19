import {
  phrases,
  phrasesToSegments,
  PhrasesTypeEnum,
  SegmentsTypeEnum,
} from '@/server/db/schema'
import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { t, type Static } from 'elysia'

export type PhraseInsert = Static<typeof phraseInsert>
const phraseInsert = createInsertSchema(phrases, {})
export type PhraseSelect = Static<typeof phraseSelect>
const phraseSelect = createSelectSchema(phrases, {})
export type PhraseUpdate = Static<typeof phraseUpdate>
export const phraseUpdate = createUpdateSchema(phrases)

export type PhrasesToSegmentsInsert = Static<typeof phrasesToSegmentsInsert>
const phrasesToSegmentsInsert = createInsertSchema(phrasesToSegments, {
  pos: t.UnionEnum(SegmentsTypeEnum),
})

const commonRemovedProperties = [
  'definitions',
  'exampleCharText',
  'examplePinyinText',
  'exampleTranslation',
  'pinyinTextNoTones',
] as const
const commonRedefinedProperties = t.Object({
  definitions: t.Array(t.String()),
  example: t.Optional(
    t.Object({
      charText: t.String(),
      pinyinText: t.String(),
      translation: t.String(),
    }),
  ),
})

const phrasesPostInputFlat = t.Intersect([
  t.Omit(phraseInsert, commonRemovedProperties),
  commonRedefinedProperties,
])

const segmentsPostInput = t.Intersect([
  phrasesPostInputFlat,
  t.Object({
    order: t.Number(),
    pos: t.UnionEnum(SegmentsTypeEnum),
  }),
])

export type SegmentsGetResult = Static<typeof segmentsGetResult>
const segmentsGetResult = t.Intersect([segmentsPostInput])
export type PhrasesPostInput = Static<typeof phrasesPostInput>
export const phrasesPostInput = t.Intersect([
  t.Omit(phrasesPostInputFlat, ['type']),
  t.Object({
    segments: t.Optional(t.Array(segmentsPostInput)),
  }),
])
export type PhrasesGetResultFlat = Static<typeof phrasesGetResultFlat>
const phrasesGetResultFlat = t.Intersect([
  t.Omit(phraseSelect, commonRemovedProperties),
  commonRedefinedProperties,
])
export type PhrasesGetResult = Static<typeof phrasesGetResult>
export const phrasesGetResult = t.Intersect([
  phrasesGetResultFlat,
  t.Object({
    segments: t.Array(segmentsGetResult),
  }),
])

export type PhrasesPutInput = Static<typeof phrasesPutInput>
export const phrasesPutInput = t.Intersect([
  t.Omit(phraseUpdate, commonRemovedProperties),
  t.Partial(commonRedefinedProperties),
  t.Object({
    segments: t.Optional(t.Array(segmentsGetResult)),
  }),
])
export type PhrasesQuery = Static<typeof phrasesQuery>
export const phrasesQuery = t.Object({
  charText: t.Optional(t.String()),
  pinyinText: t.Optional(t.String()),
})
