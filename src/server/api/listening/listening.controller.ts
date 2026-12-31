import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { stripToSchema } from '../response'
import { ListeningDto } from './listening.schema'
import { ListeningService } from './listening.service'

export const listeningController = new Elysia({ prefix: '/listening' })
  .derive(deriveUserHelper)
  .get('pairs', ({ user }) =>
    stripToSchema(ListeningDto.output.pairs, ListeningService.pairs(user.id)),
  )
