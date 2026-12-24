import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { stripToSchema } from '../response'
import { TonesDto } from './tones.schema'
import { TonesService } from './tones.service'

export const tonesController = new Elysia({ prefix: '/tones' })
  .derive(deriveUserHelper)
  .get('words', ({ user }) =>
    stripToSchema(TonesDto.output.words, TonesService.words(user.id)),
  )
  .get(
    'alike',
    ({ query, user }) =>
      stripToSchema(
        TonesDto.output.alike,
        TonesService.alike(query.ids, user.id),
      ),
    { query: TonesDto.input.alike },
  )
