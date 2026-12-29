/** What is trained in rounds without due dates; tones by hearing and by speaking. */
export const TRAININGS = [
  'characters',
  'parts',
  'hear',
  'speak',
  'grammar',
] as const
export type TrainingName = (typeof TRAININGS)[number]
