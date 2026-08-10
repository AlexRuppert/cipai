import {
  characterComponents,
  CharacterComponentTypeEnum,
  characters,
} from '@/server/db/schema'
import { createInsertSchema, createSelectSchema } from 'drizzle-typebox'
import { t, type Static } from 'elysia'

export type CharacterInsert = Static<typeof characterInsert>
const characterInsert = createInsertSchema(characters)

export type CharacterComponentInsert = Static<typeof characterComponentInsert>
const characterComponentInsert = createInsertSchema(characterComponents)

const characterComponentSelect = createSelectSchema(characterComponents)
const characterSelect = createSelectSchema(characters)

const characterComponentPostInput = t.Intersect([
  t.Omit(characterComponentInsert, ['id', 'key', 'notes']),
  t.Object({
    type: t.UnionEnum(CharacterComponentTypeEnum),
    notes: t.Optional(characterComponentInsert.properties.notes),
  }),
])

const characterComponentGetResult = t.Intersect([
  characterComponentSelect,
  t.Object({
    type: t.UnionEnum(CharacterComponentTypeEnum),
  }),
])

export type CharactersPostInput = Static<typeof charactersPostInput>
export const charactersPostInput = t.Intersect([
  t.Omit(characterInsert, ['id', 'key']),

  t.Object({
    components: t.Array(characterComponentPostInput),
  }),
])

export type CharactersGetResult = Static<typeof charactersGetResult>
export const charactersGetResult = t.Intersect([
  characterSelect,
  t.Object({
    components: t.Array(characterComponentGetResult),
  }),
])

export type CharactersQuery = Static<typeof charactersQuery>
export const charactersQuery = t.Object({
  char: t.Optional(t.String()),
  pinyin: t.Optional(t.String()),
})
