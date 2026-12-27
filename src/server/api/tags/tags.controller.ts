import { deriveUserHelper } from '@/server/api/context'
import { idColumn } from '@/server/api/schema'
import { getDbErrorCode } from '@/server/db/errors'
import Elysia, { NotFoundError } from 'elysia'
import { TagDto } from './tags.schema'
import { TagsService } from './tags.service'

export const tagsController = new Elysia({ prefix: '/tags' })
  .derive(deriveUserHelper)
  .get(
    '',
    async ({ query, user }) => {
      const tags = await TagsService.all(query, user.id)
      return tags
    },
    {
      query: TagDto.input.query,
    },
  )
  .get(
    ':id',
    async ({ params, user }) => {
      const tag = await TagsService.get(params.id, user.id)
      if (!tag) throw new NotFoundError()
      return tag
    },
    {
      params: idColumn,
    },
  )
  .post(
    '',
    async ({ body, user }) => {
      const tag = await TagsService.create(body, user.id)
      if (!tag) throw new NotFoundError()
      return tag
    },
    {
      body: TagDto.input.post,
    },
  )
  .put(
    ':id',
    async ({ params, body, user, status }) => {
      try {
        const tag = await TagsService.update(params.id, body, user.id)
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
      body: TagDto.input.put,
    },
  )
  .delete(
    ':id',
    async ({ params, user, status }) => {
      const deleted = TagsService.delete(params.id, user.id)
      return deleted ?? status(204)
    },
    {
      params: idColumn,
    },
  )
  .post(
    'merge',
    ({ body, user, status }) => TagsService.merge(body, user.id) ?? status(404),
    {
      body: TagDto.input.merge,
    },
  )
  .post(
    'assign',
    ({ body, user, status }) => {
      TagsService.assignToCards(body, user.id)
      return status(204)
    },
    {
      body: TagDto.input.assign,
    },
  )
