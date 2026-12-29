import type { Reason, TrainingGroup } from '../training/choices'
import type { Skill } from './settings'

const REASONS = {
  chosen: 'you chose it',
  missed: 'missed lately',
  learning: 'getting there',
  refresh: 'to refresh',
}

interface Wording {
  label: string
  /** What a round is, on the start screen. */
  intro: string
  /** Title of the table with the progress. */
  overview: string
  /** For what was never asked. */
  unknown: string
  /** Inside a sentence about tones that are certain. */
  certain: string
  reasons: Record<Reason, string>
}

export const WORDING: Record<Skill, Wording> = {
  hear: {
    label: 'Hear',
    intro: 'Hear ten words and tap the tones you heard.',
    overview: 'What you hear',
    unknown: 'Not heard yet',
    certain: 'you hear with certainty',
    reasons: { ...REASONS, new: 'not heard yet' },
  },
  speak: {
    label: 'Speak',
    intro: 'Say ten words, and the app checks your tones.',
    overview: 'What you say',
    unknown: 'Not spoken yet',
    certain: 'you say with certainty',
    reasons: { ...REASONS, new: 'not spoken yet' },
  },
}

export const groupNames = (skill: Skill): Record<TrainingGroup, string> => ({
  all: 'All',
  missed: 'Missed lately',
  learning: 'Getting there',
  new: WORDING[skill].unknown,
})
