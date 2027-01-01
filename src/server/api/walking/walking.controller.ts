import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { ReaderTextsService } from '../reader/reader-texts.service'
import { stripToSchema } from '../response'
import { idColumn } from '../schema'
import { WalkingDto } from './walking.schema'
import { WalkingService } from './walking.service'

export const walkingController = new Elysia({ prefix: '/walking' })
  .derive(deriveUserHelper)
  .get(
    'round',
    async ({ query, user }) =>
      stripToSchema(
        WalkingDto.output.round,
        await WalkingService.round(query, user.id),
      ),
    { query: WalkingDto.input.round },
  )
  .get('unprepared', ({ user }) =>
    stripToSchema(
      WalkingDto.output.unprepared,
      ReaderTextsService.unprepared(user.id),
    ),
  )
  .get(
    'text/:id',
    ({ params: { id }, status, user }) => {
      const text = WalkingService.text(id, user.id)
      return text ? stripToSchema(WalkingDto.output.text, text) : status(404)
    },
    { params: idColumn },
  )
