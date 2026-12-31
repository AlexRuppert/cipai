/**
 * What is trained in rounds without due dates; tones by hearing and by speaking, and
 * by ear only the sounds that are easily confused and kinds of numbers. Mix-ups are pairs that
 * the user confused anywhere.
 */
export const TRAININGS = [
  'characters',
  'parts',
  'hear',
  'speak',
  'sounds',
  'numbers',
  'grammar',
  'mix-ups',
] as const
export type TrainingName = (typeof TRAININGS)[number]
