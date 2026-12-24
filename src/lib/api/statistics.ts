import type { Day } from '@/lib/statistics/days'
import type { StatisticsDto } from '@/server/api/statistics/statistics.schema'
import { client } from './client'
import { errorHandler } from './error-handler'

/** Eden turns texts that look like a date into a `Date`, although the type says text. */
const asText = <T extends { day: Day }>(items: T[]): T[] =>
  items.map((item) => ({
    ...item,
    day: new Date(item.day).toISOString().slice(0, 10),
  }))

export class StatisticsApi {
  /** Days are those of the time zone of this device. Null if it failed. */
  static async get(): Promise<StatisticsDto.Output | null> {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    const { data, error } = await client.api.statistics.get({
      query: { timeZone },
    })
    const statistics = errorHandler<StatisticsDto.Output | null>(
      null,
      data,
      error,
    )
    if (!statistics) return null
    const { days, growth, forecast } = statistics
    return {
      ...statistics,
      days: asText(days),
      growth: asText(growth),
      forecast: { ...forecast, days: asText(forecast.days) },
    }
  }
}
