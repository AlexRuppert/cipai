import type { WordSource } from '../reader/text-wishes'
import type { QuestionKind } from './plan'

/** How hard the sentences and the wrong choices of a round are. */
export const Difficulties = ['easier', 'normal', 'harder'] as const
export type Difficulty = (typeof Difficulties)[number]

/** "suggested" are often forgotten words, then the least known. */
export const RoundSources = [
  'suggested',
  'shaky',
  'forgotten',
  'recent',
  'tags',
] as const satisfies readonly ('suggested' | WordSource)[]
export type RoundSource = (typeof RoundSources)[number]

export const QuestionKinds = [
  'gap',
  'riddle',
  'duel',
  'odd',
  'listen',
  'reply',
  'mystery',
] as const satisfies readonly QuestionKind[]

/** What a round of mixed practice should be like. Kept with the account. */
export interface MixedWishes {
  difficulty: Difficulty
  source: RoundSource
  /** For the source "tags": words with any of them. */
  tagIds: number[]
  formats: QuestionKind[]
  isShort: boolean
}

export const DEFAULT_MIXED_WISHES: Readonly<MixedWishes> = {
  difficulty: 'normal',
  source: 'suggested',
  tagIds: [],
  formats: [...QuestionKinds],
  isShort: false,
}

/** Duels need a similar word, and there is only one story, so these cannot fill a round. */
const canFillRound = (kind: QuestionKind) =>
  kind !== 'duel' && kind !== 'mystery'

/** Turns a format on or off. The last one that can fill a round stays on. */
export function switchFormat(
  formats: readonly QuestionKind[],
  kind: QuestionKind,
): QuestionKind[] {
  const changed = QuestionKinds.filter(
    (other) => formats.includes(other) !== (other === kind),
  )
  return changed.some(canFillRound) ? changed : [...formats]
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easier: 'Easier',
  normal: 'Normal',
  harder: 'Harder',
}
export const FORMAT_LABELS: Record<QuestionKind, string> = {
  gap: 'Missing word',
  riddle: 'Riddle',
  duel: 'Similar words',
  odd: 'Absurd word',
  listen: 'Listening',
  reply: 'Chat reply',
  mystery: 'Mini mystery',
}
