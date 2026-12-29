import { SKILL_NAMES, type Skill } from '../flashcard/directions'
import type { PracticeStyle } from '../flashcard/practice'
import type { Strictness } from '../tones/strictness'
import {
  DEFAULT_MIXED_WISHES,
  type MixedWishes,
} from '../mixed-practice/wishes'
import { DEFAULT_TEXT_WISHES, type TextWishes } from '../reader/text-wishes'

/**
 * How likely a word should still be known when it comes up again. Small differences
 * matter: Good three times in a row waits 5, 26 and 92 days at 90%, and 2, 9 and 28 at 93%.
 */
export const RETENTION = { relaxed: 0.9, normal: 0.93, thorough: 0.95 } as const
export type RetentionLevel = keyof typeof RETENTION
export const RetentionLevels = ['relaxed', 'normal', 'thorough'] as const

/** The lengths of a review session to choose from. */
export const SESSION_MINUTES = [3, 5, 8, 10, 15]

/** 30 minutes could be chosen once and may still be saved. */
export const offeredMinutes = (minutes: number) =>
  Math.min(minutes, Math.max(...SESSION_MINUTES))

/**
 * Settings that belong to the account and apply on every device. To add one, extend this
 * type, its default and `UserSettingsDto`; the database needs no migration.
 * Settings of a single device, such as the AI key, are in `src/stores/app.ts`.
 */
export interface UserSettings {
  /** How safely words should be remembered; see `RETENTION`. */
  retention: RetentionLevel
  /** How long a review session should take. */
  sessionMinutes: number
  /** Listen reviews show pinyin instead of playing audio. */
  listenWithPinyin: boolean
  /** Ratings count only after a tap on a button, instead of with the last rating. */
  confirmRatings: boolean
  /** The ratings are in the left corner instead of the right. */
  leftHanded: boolean
  /** A tap on a character of a word or sentence also reads all of it aloud. */
  readOnTap: boolean
  /** What a word practices when it is added; can be changed on each card. */
  newWordSkills: Skill[]
  /** Shows what got better, milestones and the week. Off hides all of it. */
  encouragement: boolean
  /** How many days a week the user wants to learn; 0 without a plan. */
  weeklyDays: number
  /** How exactly spoken tones must fit when their pitch is checked. */
  toneStrictness: Strictness
  /** How practice asks. */
  practiceStyle: PracticeStyle
  /** What was chosen for the last text by AI; also used for the text of the day. */
  textWishes: Readonly<TextWishes>
  /** What was chosen for the last round of mixed practice. */
  mixedWishes: Readonly<MixedWishes>
}

export const DEFAULT_USER_SETTINGS: Readonly<UserSettings> = {
  retention: 'normal',
  sessionMinutes: 5,
  listenWithPinyin: false,
  confirmRatings: false,
  leftHanded: false,
  readOnTap: true,
  newWordSkills: [...SKILL_NAMES],
  encouragement: true,
  weeklyDays: 0,
  toneStrictness: 'normal',
  practiceStyle: 'questions',
  textWishes: DEFAULT_TEXT_WISHES,
  mixedWishes: DEFAULT_MIXED_WISHES,
}
