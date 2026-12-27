import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { idColumn } from '../schema'
import { GrammarSentencesService } from './grammar-sentences.service'
import { GrammarDto } from './grammar.schema'
import { GrammarService } from './grammar.service'

export const grammarController = new Elysia({ prefix: '/grammar' })
  .derive(deriveUserHelper)
  .get('states', ({ user }) => GrammarService.states(user.id))
  .put(
    'states',
    ({ body, user }) => {
      GrammarService.change(body.changes, user.id)
      return GrammarService.states(user.id)
    },
    { body: GrammarDto.input.states },
  )
  .get('sentences', ({ user }) => GrammarSentencesService.all(user.id))
  .post(
    'sentences',
    ({ body, user }) => GrammarSentencesService.add(body.sentences, user.id),
    { body: GrammarDto.input.sentences },
  )
  .delete(
    'sentences/:id',
    ({ params, user, status }) => {
      if (!GrammarSentencesService.remove(params.id, user.id))
        return status(404)
    },
    { params: idColumn },
  )
