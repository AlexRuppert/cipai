import type {
  ProgressDto,
  StatisticsDto,
} from '@/server/api/statistics/statistics.schema'
import { client } from './client'
import { errorHandler } from './error-handler'

const { timeZone } = Intl.DateTimeFormat().resolvedOptions()

export class StatisticsApi {
  /** Null if the user turned it off, or if it failed: it is never worth a message. */
  static async getProgress(): Promise<ProgressDto.Output['progress']> {
    const { data } = await client.api.statistics.progress.get({
      query: { timeZone },
    })
    return data?.progress ?? null
  }

  /** Days are those of the time zone of this device. Null if it failed. */
  static async get(): Promise<StatisticsDto.Output | null> {
    const { data, error } = await client.api.statistics.get({
      query: { timeZone },
    })
    return errorHandler<StatisticsDto.Output | null>(null, data, error)
  }
}
