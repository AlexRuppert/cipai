import { auth } from '@/auth'
import { deriveUserHelper } from '@/server/api/utils'
import {
  flashcardPostInput,
  flashcardPutInput,
  flashcardsQuery,
} from '@/server/api/flashcards/flashcards.schema'
import { idColumn } from '@/server/api/utils'
import { getDbErrorCode } from '@/server/db/utils'
import type { User } from 'better-auth'
import Elysia, { NotFoundError } from 'elysia'
import { FlashcardsService } from './flashcards.service'

export const flashcardsController = new Elysia({ prefix: '/flashcards' })
  .derive(deriveUserHelper)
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
    async ({ params, user, status }) => {
      console.log(user)

      const flashcard = await FlashcardsService.get(params.id, user.id)
      if (!flashcard) return status(404)
      return flashcard
    },
    {
      params: idColumn,
      auth: true,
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
