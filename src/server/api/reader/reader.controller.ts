import { MAX_SAVED_TEXTS } from '@/lib/reader/saved-text'
import { deriveUserHelper } from '@/server/api/context'
import { idColumn } from '@/server/api/schema'
import Elysia from 'elysia'
import { stripToSchema } from '../response'
import { ReaderDto } from './reader.schema'
import { ReaderService } from './reader.service'
import { ReaderTextsService } from './reader-texts.service'

export const readerController = new Elysia({ prefix: '/reader' })
  .derive(deriveUserHelper)
  // POST only because a text is too long for an address
  .post(
    '',
    async ({ body, user }) => {
      const split = ReaderService.split(body.text)
      ReaderTextsService.refresh(body.text, split, user.id)
      return stripToSchema(
        ReaderDto.output,
        await ReaderService.read(split, user.id),
      )
    },
    { body: ReaderDto.input.text },
  )
  .post(
    'words',
    async ({ body, user }) =>
      stripToSchema(
        ReaderDto.found,
        await ReaderService.findListed(body.words, user.id),
      ),
    { body: ReaderDto.input.words },
  )
  .put(
    'known',
    ({ body, user }) =>
      ReaderService.setKnown(body.phraseIds, body.isKnown, user.id),
    { body: ReaderDto.input.known },
  )
  .get('texts', ({ user }) => ReaderTextsService.all(user.id))
  .post(
    'texts',
    ({ body, user, status }) =>
      ReaderTextsService.create(body, user.id) ??
      status(409, `There is room for ${MAX_SAVED_TEXTS} texts.`),
    { body: ReaderDto.input.content },
  )
  .put(
    'texts/:id',
    ({ params, body, user, status }) =>
      ReaderTextsService.update(params.id, body, user.id) || status(404),
    { params: idColumn, body: ReaderDto.input.content },
  )
  .delete(
    'texts/:id',
    ({ params, user, status }) => {
      if (!ReaderTextsService.delete(params.id, user.id)) return status(404)
    },
    { params: idColumn },
  )
