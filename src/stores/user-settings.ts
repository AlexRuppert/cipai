import { SettingsApi } from '@/lib/api/settings'
import {
  DEFAULT_USER_SETTINGS,
  type UserSettings,
} from '@/lib/settings/user-settings'
import { onOtherUser } from '@/lib/auth/user-change'
import { writable } from '@/lib/svelte.svelte'

/** Settings of the account; views that use them load them first. */
export let userSettings = writable<UserSettings>({ ...DEFAULT_USER_SETTINGS })

onOtherUser(() => (userSettings.value = { ...DEFAULT_USER_SETTINGS }))

export async function loadUserSettings() {
  userSettings.value = (await SettingsApi.get()) ?? userSettings.value
}

export async function updateUserSettings(patch: Partial<UserSettings>) {
  const before = userSettings.value
  userSettings.value = { ...before, ...patch }
  userSettings.value = (await SettingsApi.update(patch)) ?? before
}
