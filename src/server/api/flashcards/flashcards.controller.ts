import { deriveUserHelper } from '@/server/api/context'
import {
  FlashcardDto,
  FlashcardPageDto,
  PracticePageDto,
  ScheduledPageDto,
  WellKnownDto,
} from '@/server/api/flashcards/flashcards.schema'
import { idColumn } from '@/server/api/schema'
import { subSeconds } from 'date-fns'
import Elysia, { NotFoundError } from 'elysia'
import { BulkService } from './bulk.service'
import { FlashcardsService } from './flashcards.service'
import { LibraryService } from './library.service'
import { ReviewService } from './review.service'
import { BackupDto } from './backup.schema'
import { ExportService } from './export.service'
import { ImportService } from './import.service'
import { IntroductionService } from './introduction.service'
import { MixedPracticeInput } from './flashcards.schema'
import { MixedPracticeService } from './mixed-practice.service'
import { PracticeService } from './practice.service'
import { WellKnownService } from './well-known.service'
import { stripToSchema } from '../response'
import { refuse } from '../word-lists/word-lists.controller'

export const flashcardsController = new Elysia({ prefix: '/flashcards' })
  .derive(deriveUserHelper)
  .get(
    '',
    async ({ query, user }) => {
      const page = await LibraryService.all(query, user.id)
      return stripToSchema(FlashcardPageDto, page)
    },
    {
      query: FlashcardDto.input.query,
    },
  )
  .get(
    'scheduled',
    async ({ query, user }) => {
      const page = await LibraryService.getScheduled(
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
  .get(
    'well-known',
    async ({ query, user }) =>
      stripToSchema(
        WellKnownDto,
        await WellKnownService.choose(query, user.id),
      ),
    {
      query: FlashcardDto.input.wellKnownQuery,
    },
  )
  // these only read, but a selection is too long for an address
  .post(
    'mixed-practice',
    ({ body, user }) => MixedPracticeService.choose(body, user.id),
    { body: MixedPracticeInput },
  )
  .post(
    'introductions',
    ({ body, user }) => IntroductionService.choose(body.ids, user.id),
    { body: FlashcardDto.input.introductions },
  )
  .post('export', ({ body, user }) => ExportService.words(body, user.id), {
    body: FlashcardDto.input.export,
  })
  .post(
    'for-tagging',
    ({ body, user }) => LibraryService.forTagging(body, user.id),
    { body: FlashcardDto.input.cards },
  )
  .post(
    'many/summary',
    ({ body, user }) => BulkService.summary(body.ids, user.id),
    { body: FlashcardDto.input.many },
  )
  .get('many/ids', ({ query, user }) => BulkService.ids(query, user.id), {
    query: FlashcardDto.input.idsQuery,
  })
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
      if (!FlashcardsService.delete([params.id], user.id)) return status(404)
    },
    {
      params: idColumn,
    },
  )
  .post(
    ':id/reviews',
    async ({ params, body, user, status }) => {
      const { ratings, secondsAgo = 0 } = body
      const result = ReviewService.review(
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
      const result = ReviewService.undoReview(params.id, body.answers, user.id)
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
      if (!ReviewService.reset([params.id], user.id)) return status(404)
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
      if (!ReviewService.setSkills(ids, body.skills, user.id))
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
    'many/skills',
    ({ body, user }) => ({
      count: ReviewService.setSkills(body.ids, body.skills, user.id),
    }),
    { body: FlashcardDto.input.skillsOfMany },
  )
  .put(
    'many/tag',
    ({ body, user, status }) => {
      const changed = BulkService.setTag(body, user.id)
      return changed ? { changed } : status(404)
    },
    { body: FlashcardDto.input.tagOfMany },
  )
  .put(
    'many/list',
    ({ body, user }) => {
      const changed = BulkService.setList(body, user.id)
      return typeof changed === 'string' ? refuse(changed) : { changed }
    },
    { body: FlashcardDto.input.listOfMany },
  )
  .post(
    'many/reset',
    ({ body, user }) => ({
      count: ReviewService.reset(body.ids, user.id),
    }),
    { body: FlashcardDto.input.many },
  )
  .post(
    'many/remove',
    ({ body, user }) => ({
      count: FlashcardsService.delete(body.ids, user.id),
    }),
    { body: FlashcardDto.input.many },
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
