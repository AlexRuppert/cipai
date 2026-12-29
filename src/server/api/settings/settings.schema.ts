import {
  RetentionLevels,
  type UserSettings,
} from '@/lib/settings/user-settings'
import {
  GrammarModes,
  MAX_WISHED_TAGS,
  TEXT_LENGTHS,
  TextKinds,
  WordAmounts,
  WordSources,
} from '@/lib/reader/text-wishes'
import {
  Difficulties,
  QuestionKinds,
  RoundSources,
} from '@/lib/mixed-practice/wishes'
import { PRACTICE_STYLES } from '@/lib/flashcard/practice'
import { Strictnesses } from '@/lib/tones/strictness'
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
  toneStrictness: oneOf(Strictnesses),
  practiceStyle: oneOf(PRACTICE_STYLES),
  textWishes: t.Object({
    length: t.Integer({
      minimum: Math.min(...TEXT_LENGTHS),
      maximum: Math.max(...TEXT_LENGTHS),
    }),
    learning: oneOf(WordAmounts),
    newWords: oneOf(WordAmounts),
    source: oneOf(WordSources),
    tagIds: t.Array(t.Integer(), { maxItems: MAX_WISHED_TAGS }),
    kind: oneOf(TextKinds),
    grammar: oneOf(GrammarModes),
  }),
  mixedWishes: t.Object({
    difficulty: oneOf(Difficulties),
    source: oneOf(RoundSources),
    tagIds: t.Array(t.Integer(), { maxItems: MAX_WISHED_TAGS }),
    formats: t.Array(oneOf(QuestionKinds), {
      minItems: 1,
      maxItems: QuestionKinds.length,
    }),
    isShort: t.Boolean(),
  }),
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
