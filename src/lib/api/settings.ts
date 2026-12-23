import type { UserSettings } from '@/lib/settings/user-settings'
import { client } from './client'
import { errorHandler } from './error-handler'

export class SettingsApi {
  static async get(): Promise<UserSettings | null> {
    const { data, error } = await client.api.settings.get()
    return errorHandler<UserSettings | null>(null, data, error)
  }

  static async update(
    patch: Partial<UserSettings>,
  ): Promise<UserSettings | null> {
    const { data, error } = await client.api.settings.patch(patch)
    return errorHandler<UserSettings | null>(null, data, error)
  }
}
