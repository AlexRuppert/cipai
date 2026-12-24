import { isTimeZone } from '@/lib/statistics/days'
import { deriveUserHelper } from '@/server/api/context'
import Elysia from 'elysia'
import { stripToSchema } from '../response'
import { ProgressService } from './progress.service'
import { ProgressDto, StatisticsDto } from './statistics.schema'
import { StatisticsService } from './statistics.service'

export const statisticsController = new Elysia({ prefix: '/statistics' })
  .derive(deriveUserHelper)
  .get(
    '',
    async ({ query, user, status }) => {
      if (!isTimeZone(query.timeZone)) return status(422, 'Unknown time zone')
      return stripToSchema(
        StatisticsDto.output,
        await StatisticsService.get(user.id, query.timeZone),
      )
    },
    { query: StatisticsDto.input.query },
  )
  .get(
    'progress',
    ({ query, user, status }) => {
      if (!isTimeZone(query.timeZone)) return status(422, 'Unknown time zone')
      return stripToSchema(ProgressDto.output, {
        progress: ProgressService.get(user.id, query.timeZone),
      })
    },
    { query: StatisticsDto.input.query },
  )
