import {
  DEFAULT_USER_SETTINGS,
  type UserSettings,
} from '@/lib/settings/user-settings'
import db, { type DbExecutor } from '@/server/db/connection'
import { userSettingsTable } from '@/server/db/schema'
import { Value } from '@sinclair/typebox/value'
import { eq } from 'drizzle-orm'
import { UserSettingsDto } from './settings.schema'

/** Replaces what is missing or no longer valid by its default. */
export function withDefaults(stored: Record<string, unknown>): UserSettings {
  const valid = Object.entries(UserSettingsDto.settings).flatMap(
    ([name, schema]) =>
      Value.Check(schema, stored[name]) ? [[name, stored[name]]] : [],
  )
  return { ...DEFAULT_USER_SETTINGS, ...Object.fromEntries(valid) }
}

export abstract class SettingsService {
  private static stored(userId: string, executor: DbExecutor = db) {
    const row = executor
      .select({ settings: userSettingsTable.settings })
      .from(userSettingsTable)
      .where(eq(userSettingsTable.userId, userId))
      .get()
    return row?.settings ?? {}
  }

  static get(userId: string, executor: DbExecutor = db): UserSettings {
    return withDefaults(SettingsService.stored(userId, executor))
  }

  /** Stores only what the user chose, so that a new default reaches everyone else. */
  static update(
    userId: string,
    patch: UserSettingsDto.Input.Patch,
  ): UserSettings {
    return db.transaction((tx) => {
      const settings = { ...SettingsService.stored(userId, tx), ...patch }
      tx.insert(userSettingsTable)
        .values({ userId, settings })
        .onConflictDoUpdate({
          target: userSettingsTable.userId,
          set: { settings },
        })
        .run()
      return withDefaults(settings)
    })
  }
}
