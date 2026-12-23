import {
  RetentionLevels,
  type UserSettings,
} from '@/lib/settings/user-settings'
import { oneOf, skillsOn } from '../schema'
import { t, type Static, type TSchema } from 'elysia'

// Defaults are in DEFAULT_USER_SETTINGS. Set here, they would be added to every change.
const settings = {
  retention: oneOf(RetentionLevels),
  sessionMinutes: t.Integer({ minimum: 1, maximum: 120 }),
  listenWithPinyin: t.Boolean(),
  newWordSkills: skillsOn,
} as const satisfies Record<keyof UserSettings, TSchema>

export const UserSettingsDto = {
  settings,
  input: { patch: t.Partial(t.Object(settings)) },
} as const
export namespace UserSettingsDto {
  export namespace Input {
    export type Patch = Static<typeof UserSettingsDto.input.patch>
  }
}
