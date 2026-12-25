import {
  RetentionLevels,
  type UserSettings,
} from '@/lib/settings/user-settings'
import { oneOf, oneOrMoreSkills } from '../schema'
import { t, type Static, type TSchema } from 'elysia'

// Defaults are in DEFAULT_USER_SETTINGS. Set here, they would be added to every change.
const settings = {
  retention: oneOf(RetentionLevels),
  sessionMinutes: t.Integer({ minimum: 1, maximum: 120 }),
  listenWithPinyin: t.Boolean(),
  confirmRatings: t.Boolean(),
  leftHanded: t.Boolean(),
  readOnTap: t.Boolean(),
  newWordSkills: oneOrMoreSkills,
  encouragement: t.Boolean(),
  weeklyDays: t.Integer({ minimum: 0, maximum: 7 }),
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
