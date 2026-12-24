import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { stripToSchema } from '../response'
import { ReaderDto } from './reader.schema'
import { ReaderService } from './reader.service'

export const readerController = new Elysia({ prefix: '/reader' })
  .derive(deriveUserHelper)
  // POST only because a text is too long for an address
  .post(
    '',
    async ({ body, user }) =>
      stripToSchema(
        ReaderDto.output,
        await ReaderService.read(body.text, user.id),
      ),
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
    ({ body, user }) => {
      ReaderService.setKnown(body.phraseIds, body.isKnown, user.id)
      return { saved: true }
    },
    { body: ReaderDto.input.known },
  )
