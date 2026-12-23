import { deriveUserHelper } from '@/server/api/context'
import { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { idColumn } from '@/server/api/schema'
import Elysia, { NotFoundError, t } from 'elysia'
import { FlashcardsService } from './flashcards.service'
import { stripToSchema } from '../response'

export const flashcardsController = new Elysia({ prefix: '/flashcards' })
  .derive(deriveUserHelper)
  .get(
    '',
    async ({ query, user }) => {
      const flashcards = await FlashcardsService.all(query, user.id)
      return stripToSchema(t.Array(FlashcardDto.output.get), flashcards)
    },
    {
      query: FlashcardDto.input.query,
    },
  )
  .get(
    'scheduled',
    async ({ query, user }) => {
      const flashcards = await FlashcardsService.getScheduled(
        user.id,
        query.dueInDays ?? 2,
        query.limit ?? 20,
      )
      return stripToSchema(t.Array(FlashcardDto.output.get), flashcards)
    },
    {
      query: t.Object({
        dueInDays: t.Optional(t.Number({ minimum: 0 })),
        limit: t.Optional(t.Number({ minimum: 1 })),
      }),
    },
  )
  .get(
    ':id',
    async ({ params, user, status }) => {
      const flashcard = await FlashcardsService.get(params.id, user.id)
      if (!flashcard) return status(404)
      return stripToSchema(FlashcardDto.output.get, flashcard)
    },
    {
      params: idColumn,
    },
  )
  .post(
    '',
    async ({ body, user }) => {
      const flashcard = await FlashcardsService.create(body, user.id)
      if (!flashcard) throw new NotFoundError()
      return stripToSchema(FlashcardDto.output.get, flashcard)
    },
    {
      body: FlashcardDto.input.post,
    },
  )
  .post(
    ':id/tags',
    async ({ params, body, user, status }) => {
      const flashcard = await FlashcardsService.assignTags(
        params.id,
        body.tagIds,
        user.id,
      )
      if (!flashcard) return status(404)
      return stripToSchema(FlashcardDto.output.get, flashcard)
    },
    {
      params: idColumn,
      body: FlashcardDto.input.tags,
    },
  )
  .delete(
    ':id/tags',
    async ({ params, body, user, status }) => {
      const flashcard = await FlashcardsService.removeTags(
        params.id,
        body.tagIds,
        user.id,
      )
      if (!flashcard) return status(404)
      return stripToSchema(FlashcardDto.output.get, flashcard)
    },
    {
      params: idColumn,
      body: FlashcardDto.input.tags,
    },
  )
