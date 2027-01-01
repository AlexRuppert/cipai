import type { ListeningDto } from '@/server/api/listening/listening.schema'
import { certaintyOf, drawAll } from '../training/certainty'
import { reasonOf, type Reason, type WithAnswers } from '../training/choices'
import {
  makeNumber,
  spread,
  type NumberKind,
  type SpokenNumber,
} from './numbers'

export type Question = {
  /** What the answer counts for: a contrast or a kind of number. */
  item: string
  /** As it was before the round, because the answers change it. */
  reason: Reason
  /** What the voice says. */
  text: string
  /** From 0 to 1, for a voice by chance that stays the same. */
  draw: number
} & (
  | { kind: 'sound'; pair: ListeningDto.Pair; asked: 0 | 1 }
  | { kind: 'number'; number: SpokenNumber }
)

const reasonFor = (item: string, training: WithAnswers) =>
  reasonOf(item, training, certaintyOf(training.answers[item]) === 'certain')

/** Pairs not heard yet come first, those of the library more often. Contrasts without a pair are skipped. */
export function planSounds(
  contrasts: string[],
  training: WithAnswers,
  pairs: ListeningDto.Pair[],
  /** Gets what the round takes. */
  heard: Set<ListeningDto.Pair>,
  random: () => number = Math.random,
): Question[] {
  const used = new Set<ListeningDto.Pair>()
  return contrasts.flatMap((item): Question[] => {
    const all = [...drawAll(pairs, random)].filter(
      (pair) => pair.contrast === item && !used.has(pair),
    )
    const fresh = all.filter((pair) => !heard.has(pair))
    const choice = fresh.length ? fresh : all
    const pair =
      choice.find(({ words }) => words.some(({ isOwn }) => isOwn)) ?? choice[0]
    if (!pair) return []
    used.add(pair)
    heard.add(pair)
    const asked = random() < 0.5 ? 0 : 1
    const { charText: text } = pair.words[asked]
    const reason = reasonFor(item, training)
    return [{ kind: 'sound', item, reason, text, pair, asked, draw: random() }]
  })
}

export const planNumbers = (
  kinds: string[],
  training: WithAnswers,
  random: () => number = Math.random,
): Question[] =>
  spread(kinds, random).map((item) => {
    const number = makeNumber(item as NumberKind, random)
    const reason = reasonFor(item, training)
    const { charText: text } = number
    return { kind: 'number', item, reason, text, number, draw: random() }
  })
