import { MAX_SAVED_TEXTS } from '@/lib/reader/saved-text'
import { deriveUserHelper } from '@/server/api/context'
import { idColumn } from '@/server/api/schema'
import Elysia from 'elysia'
import { stripToSchema } from '../response'
import { ReaderDto } from './reader.schema'
import { ReaderService } from './reader.service'
import { ReaderMaterialService } from './reader-material.service'
import { ReaderTextsService } from './reader-texts.service'

const NO_ROOM = `There is room for ${MAX_SAVED_TEXTS} texts.`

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
  .get(
    'texts/search',
    ({ query, user }) => ReaderTextsService.search(query.query, user.id),
    { query: ReaderDto.input.search },
  )
  .get(
    'texts/:id',
    ({ params, user, status }) =>
      ReaderTextsService.get(params.id, user.id) ?? status(404),
    { params: idColumn },
  )
  .post(
    'material',
    ({ body, user }) => ReaderMaterialService.choose(body, user.id),
    { body: ReaderDto.input.material },
  )
  .post(
    'texts/delete',
    ({ body, user }) => ({
      count: ReaderTextsService.delete(body.ids, user.id),
    }),
    { body: ReaderDto.input.texts },
  )
  .get(
    'texts/:id/help',
    ({ params, user, status }) =>
      ReaderTextsService.help(params.id, user.id) ?? status(404),
    { params: idColumn },
  )
  .put(
    'texts/:id/help',
    ({ params, body, user, status }) =>
      ReaderTextsService.addHelp(params.id, body, user.id) || status(404),
    { params: idColumn, body: ReaderDto.input.help },
  )
  .put(
    'texts/:id/explanations',
    ({ params, body, user, status }) => {
      const result = ReaderTextsService.saveExplanation(
        params.id,
        body,
        user.id,
      )
      if (result === 'missing') return status(404)
      return result === 'saved' || status(409, 'The text has changed.')
    },
    { params: idColumn, body: ReaderDto.input.explanation },
  )
  .put(
    'texts/:id/finished',
    ({ params, body, user, status }) =>
      ReaderTextsService.setFinished(params.id, body.isFinished, user.id) ||
      status(404),
    { params: idColumn, body: ReaderDto.input.finished },
  )
  .put(
    'texts/:id/keep',
    ({ params, user, status }) => {
      const result = ReaderTextsService.keep(params.id, user.id)
      if (result === 'missing') return status(404)
      return result === 'kept' || status(409, NO_ROOM)
    },
    { params: idColumn },
  )
  .post(
    'texts',
    ({ body, user, status }) =>
      ReaderTextsService.create(body, user.id) ?? status(409, NO_ROOM),
    { body: ReaderDto.input.newText },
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
      if (!ReaderTextsService.delete([params.id], user.id)) return status(404)
    },
    { params: idColumn },
  )
