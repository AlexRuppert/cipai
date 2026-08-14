import { auth } from '@/auth'
import { idColumn } from '@/server/api/utils'
import { getDbErrorCode } from '@/server/db/utils'
import Elysia, { NotFoundError } from 'elysia'
import {
  flashcardPostInput,
  flashcardPutInput,
  flashcardsQuery,
} from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'

export const flashcardsController = new Elysia({ prefix: '/flashcards' })
  .get(
    '',
    async ({ query, request: { headers }, status }) => {
      const session = await auth.api.getSession({ headers })
      if (!session) return status(401)

      const flashcards = await FlashcardsService.all(query, session.user.id)
      return flashcards
    },
    {
      query: flashcardsQuery,
    },
  )
  .get(
    ':id',
    async ({ params, request: { headers }, status }) => {
      const session = await auth.api.getSession({ headers })
      if (!session) return status(401)

      const flashcard = await FlashcardsService.get(params.id, session.user.id)
      if (!flashcard) throw new NotFoundError()
      return flashcard
    },
    {
      params: idColumn,
    },
  )
  .post(
    '',
    async ({ body, request: { headers }, status }) => {
      const session = await auth.api.getSession({ headers })
      if (!session) return status(401)

      try {
        const flashcard = await FlashcardsService.create(body, session.user.id)
        if (!flashcard) throw new NotFoundError()
        return flashcard
      } catch (error) {
        if (error instanceof Error && error.message === 'FORBIDDEN') {
          return status(403, {
            error: 'Cannot create flashcards for another user',
          })
        }
        if (getDbErrorCode(error) === 'CONSTRAINT') {
          return status(409, {
            error: 'Flashcard already exists for this user and phrase',
          })
        }
        throw error
      }
    },
    {
      body: flashcardPostInput,
    },
  )
  .put(
    ':id',
    async ({ params, body, request: { headers }, status }) => {
      const session = await auth.api.getSession({ headers })
      if (!session) return status(401)

      const flashcard = await FlashcardsService.update(
        params.id,
        body,
        session.user.id,
      )
      if (!flashcard) throw new NotFoundError()
      return flashcard
    },
    {
      params: idColumn,
      body: flashcardPutInput,
    },
  )
  .delete(
    ':id',
    async ({ params, request: { headers }, status }) => {
      const session = await auth.api.getSession({ headers })
      if (!session) return status(401)

      const deleted = await FlashcardsService.delete(params.id, session.user.id)
      if (!deleted) throw new NotFoundError()
      return status(204)
    },
    {
      params: idColumn,
    },
  )
