import { deriveUserHelper } from '@/server/api/context'
import {
  FlashcardDto,
  FlashcardPageDto,
  PracticePageDto,
  ScheduledPageDto,
} from '@/server/api/flashcards/flashcards.schema'
import { idColumn } from '@/server/api/schema'
import { subSeconds } from 'date-fns'
import Elysia, { NotFoundError } from 'elysia'
import { FlashcardsService } from './flashcards.service'
import { BackupDto } from './backup.schema'
import { ExportService } from './export.service'
import { ImportService } from './import.service'
import { MixedPracticeService } from './mixed-practice.service'
import { PracticeService } from './practice.service'
import { mapProp } from '../collection'
import { stripToSchema } from '../response'

export const flashcardsController = new Elysia({ prefix: '/flashcards' })
  .derive(deriveUserHelper)
  .get(
    '',
    async ({ query, user }) => {
      const page = await FlashcardsService.all(query, user.id)
      return stripToSchema(FlashcardPageDto, page)
    },
    {
      query: FlashcardDto.input.query,
    },
  )
  .get(
    'scheduled',
    async ({ query, user }) => {
      const page = await FlashcardsService.getScheduled(
        user.id,
        query.dueInDays ?? 2,
        query,
      )
      return stripToSchema(ScheduledPageDto, page)
    },
    {
      query: FlashcardDto.input.scheduledQuery,
    },
  )
  .get(
    'practice',
    async ({ query, user }) =>
      stripToSchema(
        PracticePageDto,
        await PracticeService.list(query, user.id),
      ),
    {
      query: FlashcardDto.input.practiceQuery,
    },
  )
  .get('mixed-practice', ({ user }) => MixedPracticeService.choose(user.id))
  .get('export', ({ query, user }) => ExportService.words(query, user.id), {
    query: FlashcardDto.input.exportQuery,
  })
  .get(
    'for-tagging',
    ({ query, user }) => FlashcardsService.forTagging(query, user.id),
    { query: FlashcardDto.input.taggingQuery },
  )
  .get('backup', ({ user }) => ExportService.backup(user.id))
  .post('backup', ({ body, user }) => ImportService.load(body, user.id), {
    body: BackupDto.part,
  })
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
    'many',
    async ({ body, user }) => ({
      count: await FlashcardsService.createMany(body, user.id),
    }),
    {
      body: FlashcardDto.input.postMany,
    },
  )
  .delete(
    ':id',
    ({ params, user, status }) => {
      if (!FlashcardsService.delete(params.id, user.id)) return status(404)
    },
    {
      params: idColumn,
    },
  )
  .post(
    ':id/reviews',
    async ({ params, body, user, status }) => {
      const { ratings, secondsAgo = 0 } = body
      const result = FlashcardsService.review(
        params.id,
        ratings,
        user.id,
        subSeconds(new Date(), secondsAgo),
      )
      if (result === 'not-found') return status(404)
      if (result === 'conflict') {
        return status(409, 'This card was already reviewed or changed.')
      }
      const flashcard = await FlashcardsService.getForReview(params.id, user.id)
      if (!flashcard) return status(404)
      return stripToSchema(FlashcardDto.output.get, flashcard)
    },
    {
      params: idColumn,
      body: FlashcardDto.input.review,
    },
  )
  .post(
    ':id/reviews/undo',
    ({ params, body, user, status }) => {
      const result = FlashcardsService.undoReview(
        params.id,
        body.answers,
        user.id,
      )
      if (result === 'not-found') return status(404)
      if (result === 'conflict') {
        return status(409, 'This answer can no longer be undone.')
      }
      return { undone: true }
    },
    {
      params: idColumn,
      body: FlashcardDto.input.undo,
    },
  )
  .post(
    ':id/reset',
    async ({ params, user, status }) => {
      if (!FlashcardsService.reset(params.id, user.id)) return status(404)
      const flashcard = await FlashcardsService.get(params.id, user.id)
      if (!flashcard) return status(404)
      return stripToSchema(FlashcardDto.output.get, flashcard)
    },
    {
      params: idColumn,
    },
  )
  .put(
    ':id/note',
    ({ params, body, user, status }) =>
      FlashcardsService.saveNote(params.id, body, user.id) ?? status(404),
    {
      params: idColumn,
      body: FlashcardDto.input.note,
    },
  )
  .put(
    ':id/skills',
    async ({ params, body, user, status }) => {
      const ids = [params.id]
      if (!FlashcardsService.setSkills(ids, body.skills, user.id))
        return status(404)
      const flashcard = await FlashcardsService.get(params.id, user.id)
      if (!flashcard) return status(404)
      return stripToSchema(FlashcardDto.output.get, flashcard)
    },
    {
      params: idColumn,
      body: FlashcardDto.input.skills,
    },
  )
  .put(
    'skills',
    async ({ body, user }) => {
      const cards = await FlashcardsService.find(user.id, body.cards)
      const ids = mapProp(cards, 'id')
      return { count: FlashcardsService.setSkills(ids, body.skills, user.id) }
    },
    {
      body: FlashcardDto.input.skillsOfMany,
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
