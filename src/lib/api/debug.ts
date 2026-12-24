import { client } from './client'
import { LocalDictionaryApi } from './dictionary'
import { errorHandler } from './error-handler'

export interface DebugSchedule {
  dueNow: number
  nextDueInDays: number | null
}

export interface DebugStatus {
  /** Null if the tools are turned off or nobody is signed in. */
  schedule: DebugSchedule | null
  /** Whether this is the test account, whose library can be restored. */
  canRestore: boolean
}

export class DebugApi {
  static async status(): Promise<DebugStatus> {
    const off = { schedule: null, canRestore: false }
    const { data, error } = await client.api.debug.schedule.get()
    if (error?.status === 401) return off
    return errorHandler<DebugStatus>(off, data, error)
  }

  static async advance(
    days: number | 'next-due',
  ): Promise<DebugSchedule | null> {
    const { data, error } = await client.api.debug.advance.post({ days })
    return errorHandler<DebugSchedule | null>(null, data, error)
  }

  /** Replaces everything in the test account by the test library. */
  static async restore(): Promise<DebugSchedule | null> {
    const { data, error } = await client.api.debug.restore.post()
    LocalDictionaryApi.forgetSearches()
    return errorHandler<DebugSchedule | null>(null, data, error)
  }
}
