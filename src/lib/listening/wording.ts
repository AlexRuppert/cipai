import type { Reason, TrainingGroup } from '../training/choices'
import { CONTRAST_IDS, nameOfContrast } from './contrasts'
import { KIND_NAMES, NUMBER_KINDS, type NumberKind } from './numbers'

/** What is trained by ear besides tones. */
export const SIDES = ['sounds', 'numbers'] as const
export type Side = (typeof SIDES)[number]

export const ROUND = {
  sounds: { length: 10, perItem: 2 },
  numbers: { length: 10, perItem: 3 },
} as const satisfies Record<Side, object>
export const KEPT_ANSWERS = 8

export const UNKNOWN = 'Not heard yet'
export const GROUP_NAMES: Record<TrainingGroup, string> = {
  all: 'All',
  missed: 'Missed lately',
  learning: 'Getting there',
  new: UNKNOWN,
}
export const REASONS: Record<Reason, string> = {
  chosen: 'you chose it',
  missed: 'missed lately',
  new: 'not heard yet',
  learning: 'getting there',
  refresh: 'to refresh',
}

export const WORDING: Record<
  Side,
  {
    label: string
    intro: string
    items: readonly string[]
    nameOf: (item: string) => string
    rules: [string, ...string[]]
  }
> = {
  sounds: {
    label: 'Sounds',
    intro:
      'Hear ten words and choose which of two you heard. They differ in one sound only.',
    items: CONTRAST_IDS,
    nameOf: nameOfContrast,
    rules: [
      'A round has ten words, those from your library first.',
      'Sounds you missed lately come most often. Those you hear with certainty come rarely. The last five answers count.',
      'To train certain sounds, tap them on the start screen and choose “Train soon”.',
      'Tones are the same in both words. They have a training of their own.',
    ],
  },
  numbers: {
    label: 'Numbers',
    intro: 'Hear ten numbers and type them as digits.',
    items: NUMBER_KINDS,
    nameOf: (item) => KIND_NAMES[item as NumberKind].name,
    rules: [
      'A round has ten numbers, made up by the app.',
      'Kinds you missed lately come most often. Those you hear with certainty come rarely. The last five answers count.',
      'To train certain kinds, tap them on the start screen and choose “Train soon”.',
      'For a time, 3:20 and 15:20 are the same. In dates, the month comes first, as in Chinese.',
    ],
  },
}
