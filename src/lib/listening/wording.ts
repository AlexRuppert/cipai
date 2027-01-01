import type { Skill } from '../tones/settings'
import { CONTRAST_IDS, nameOfContrast } from './contrasts'
import { KIND_NAMES, NUMBER_KINDS, type NumberKind } from './numbers'

/** What is trained by ear and by speaking besides tones. */
export const SIDES = ['sounds', 'numbers'] as const
export type Side = (typeof SIDES)[number]

export const ROUND = {
  sounds: { length: 10, perItem: 2 },
  numbers: { length: 10, perItem: 3 },
} as const satisfies Record<Side, object>
export const KEPT_ANSWERS = 8

type Rules = [string, ...string[]]

const RECOGNITION =
  'The browser writes down what it understands. It guesses, and may send the recording to its maker.'

export const WORDING: Record<
  Side,
  {
    label: string
    intro: Record<Skill, string>
    items: readonly string[]
    nameOf: (item: string) => string
    rules: Record<Skill, Rules>
  }
> = {
  sounds: {
    label: 'Sounds',
    intro: {
      hear: 'Hear ten words and choose which of two you heard. They differ in one sound only.',
      speak:
        'Say ten words with sounds that are easily confused, and the browser checks which word it understands.',
    },
    items: CONTRAST_IDS,
    nameOf: nameOfContrast,
    rules: {
      hear: [
        'A round has ten words, those from your library first.',
        'Sounds you missed lately come most often. Those you hear with certainty come rarely. The last five answers count.',
        'To train certain sounds, tap them on the start screen and choose “Train soon”.',
        'Tones are the same in both words. They have a training of their own.',
      ],
      speak: [
        'A round has ten words, those from your library first.',
        'Sounds you missed lately come most often. Those you say with certainty come rarely. The last five answers count.',
        'The best of your first two attempts counts. Tones do not count, but the app can check them too.',
        RECOGNITION,
      ],
    },
  },
  numbers: {
    label: 'Numbers',
    intro: {
      hear: 'Hear ten numbers and type them as digits.',
      speak:
        'Read ten numbers aloud, and the browser checks what it understands.',
    },
    items: NUMBER_KINDS,
    nameOf: (item) => KIND_NAMES[item as NumberKind].name,
    rules: {
      hear: [
        'A round has ten numbers, made up by the app.',
        'Kinds you missed lately come most often. Those you hear with certainty come rarely. The last five answers count.',
        'To train certain kinds, tap them on the start screen and choose “Train soon”.',
        'For a time, 3:20 and 15:20 are the same. In dates, the month comes first, as in Chinese.',
      ],
      speak: [
        'A round has ten numbers, made up by the app.',
        'Kinds you missed lately come most often. Those you say with certainty come rarely. The last five answers count.',
        'The best of your first two attempts counts, and every correct way to say a number.',
        RECOGNITION,
      ],
    },
  },
}
