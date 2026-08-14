import { idColumn } from '@/server/api/utils'
import { getDbErrorCode } from '@/server/db/utils'
import Elysia, { NotFoundError } from 'elysia'
import { tagPostInput, tagPutInput, tagsQuery } from './tags.schema'
import { TagService } from './tags.service'

export const tagsController = new Elysia({ prefix: '/tags' })
  .get(
    '',
    async ({ query }) => {
      const tags = await TagService.all(query)
      return tags
    },
    {
      query: tagsQuery,
    },
  )
  .get(
    ':id',
    async ({ params }) => {
      const tag = await TagService.get(params.id)
      if (!tag) throw new NotFoundError()
      return tag
    },
    {
      params: idColumn,
    },
  )
  .post(
    '',
    async ({ body }) => {
      const tag = await TagService.create(body)
      if (!tag) throw new NotFoundError()
      return tag
    },
    {
      body: tagPostInput,
    },
  )
  .put(
    ':id',
    async ({ params, body, status }) => {
      try {
        const tag = await TagService.update(params.id, body)
        if (!tag) throw new NotFoundError()
        return tag
      } catch (error) {
        if (getDbErrorCode(error) === 'CONSTRAINT') {
          return status(409, {
            error: `Name ${body.name} already exists`,
          })
        } else {
          throw error
        }
      }
    },
    {
      params: idColumn,
      body: tagPutInput,
    },
  )
  .delete(
    ':id',
    async ({ params, status }) => {
      await TagService.delete(params.id)
      return status(204)
    },
    {
      params: idColumn,
    },
  )
