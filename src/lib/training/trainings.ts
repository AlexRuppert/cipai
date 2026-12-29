/**
 * What is trained in rounds without due dates; tones by hearing and by speaking. Mix-ups are pairs that
 * the user confused anywhere.
 */
export const TRAININGS = [
  'characters',
  'parts',
  'hear',
  'speak',
  'grammar',
  'mix-ups',
] as const
export type TrainingName = (typeof TRAININGS)[number]
