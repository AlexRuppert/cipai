import { SettingsApi } from '@/lib/api/settings'
import {
  DEFAULT_USER_SETTINGS,
  type UserSettings,
} from '@/lib/settings/user-settings'
import { createSharedChanges } from '@/lib/settings/shared-changes'
import { onOtherUser } from '@/lib/auth/user-change'
import { writable } from '@/lib/svelte.svelte'

/** Settings of the account, loaded at the start; views that depend on them load them again. */
export let userSettings = writable<UserSettings>({ ...DEFAULT_USER_SETTINGS })

const changes = createSharedChanges<UserSettings>({
  initial: DEFAULT_USER_SETTINGS,
  save: (patch) => SettingsApi.update(patch),
  show: (settings) => (userSettings.value = settings),
})

onOtherUser(changes.reset)

export const loadUserSettings = (isQuiet = false) =>
  changes.load(() => SettingsApi.get(isQuiet))

export const updateUserSettings = (patch: Partial<UserSettings>) =>
  changes.change(patch)
