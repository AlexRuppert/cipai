import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { type Static, t } from 'elysia'
import { tags } from '../../db/schema'
import { paginationQuery } from '../schema'

const customValidation = {
  color: t.Optional(t.String({ format: 'hex-color' })),
}

export const tagUpdate = createUpdateSchema(tags, customValidation)

export type TagInsert = Static<typeof tagInsert>
export const tagInsert = createInsertSchema(tags, customValidation)

export const tagSelect = createSelectSchema(tags)
export type TagSelect = Static<typeof tagSelect>

export type TagPostInput = Static<typeof tagPostInput>
export const tagPostInput = t.Intersect([t.Omit(tagInsert, ['id', 'userId'])])

export type TagPutInput = Static<typeof tagPutInput>
export const tagPutInput = t.Omit(tagUpdate, ['userId'])

export type TagGetResult = Static<typeof tagGetResult>
export const tagGetResult = t.Omit(tagSelect, ['userId'])

export type TagsQuery = Static<typeof tagsQuery>
export const tagsQuery = t.Object({
  name: t.Optional(t.String()),
})
