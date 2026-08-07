import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from 'drizzle-typebox'
import { type Static, t } from 'elysia'
import { tags } from '../../db/schema'
import { paginationQuery } from '../utils'

const customValidation = {
  color: t.Optional(t.String({ format: 'hex-color' })),
}

export const tagPostInput = createInsertSchema(tags, customValidation)
export const tagPutInput = createUpdateSchema(tags, customValidation)
export const tagGetResult = createSelectSchema(tags)
export type TagsQuery = Static<typeof tagsQuery>
export type TagPostInput = Static<typeof tagPostInput>
export type TagPutInput = Static<typeof tagPutInput>
export type TagGetResult = Static<typeof tagGetResult>

export const tagsQuery = t.Object({
  name: t.Optional(t.String()),
  ...paginationQuery.properties,
})
