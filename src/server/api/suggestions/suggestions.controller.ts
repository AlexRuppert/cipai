import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { stripToSchema } from '../response'
import { SuggestionsDto } from './suggestions.schema'
import { SuggestionsService } from './suggestions.service'

export const suggestionsController = new Elysia({ prefix: '/suggestions' })
  .derive(deriveUserHelper)
  .get('', async ({ user }) =>
    stripToSchema(
      SuggestionsDto.output.list,
      await SuggestionsService.list(user.id),
    ),
  )
  .get(
    'character',
    async ({ query, user }) =>
      stripToSchema(
        SuggestionsDto.output.character,
        await SuggestionsService.wordsWith(query.char, query.pinyin, user.id),
      ),
    { query: SuggestionsDto.input.character },
  )
  .put(
    'skipped',
    ({ body, user }) => {
      SuggestionsService.setSkipped(body.phraseId, body.isSkipped, user.id)
      return { saved: true }
    },
    { body: SuggestionsDto.input.skipped },
  )
