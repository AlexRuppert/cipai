import type { UserSettings } from '@/lib/settings/user-settings'
import { client } from './client'
import { errorHandler } from './error-handler'

export class SettingsApi {
  /** Quiet for loading in the background, where being signed out is no error. */
  static async get(isQuiet = false): Promise<UserSettings | null> {
    const { data, error } = await client.api.settings.get()
    if (error && isQuiet) return null
    return errorHandler<UserSettings | null>(null, data, error)
  }

  static async update(
    patch: Partial<UserSettings>,
  ): Promise<UserSettings | null> {
    const { data, error } = await client.api.settings.patch(patch)
    return errorHandler<UserSettings | null>(null, data, error)
  }
}
