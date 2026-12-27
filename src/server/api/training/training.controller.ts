import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { TrainingDto } from './training.schema'
import { TrainingService } from './training.service'

export const trainingController = new Elysia({ prefix: '/training' })
  .derive(deriveUserHelper)
  .get('', ({ user }) => TrainingService.all(user.id))
  .put(
    '',
    ({ body, user }) => {
      TrainingService.save(body.items, user.id)
      return { count: body.items.length }
    },
    { body: TrainingDto.input.put },
  )
