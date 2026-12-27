import { differenceInHours } from 'date-fns'
import { pickWeighted } from '../training/certainty'
import { inPractice, SKILLS, type Skill } from './directions'
import { levelOfCard, type CardOutline } from './filter'
import { canBePracticed } from './practice'

/** Only sessions of at least so many minutes offer well-known words at their end. */
export const MINUTES_FOR_WELL_KNOWN = 8

const WORDS = 3
/** "Solid", an index of `LEVEL_NAMES`. */
const WELL_KNOWN_LEVEL = 3
const HOURS_UNSEEN = 24

type Direction = CardOutline['directions'][number]

const seenAt = ({ lastReview }: Direction) => lastReview?.getTime() ?? 0
const lastSeen = ({ directions }: CardOutline) =>
  Math.max(0, ...directions.map(seenAt))

/** The skill that was not reviewed for the longest time. */
function longestUnseen(card: CardOutline, only?: Skill): Skill | undefined {
  return SKILLS.flatMap(({ name }) => {
    const reviewed = inPractice(card.directions, name).filter(
      ({ reps }) => reps > 0,
    )
    return reviewed.length && (!only || name === only)
      ? { name, at: Math.max(...reviewed.map(seenAt)) }
      : []
  }).toSorted((a, b) => a.at - b.at)[0]?.name
}

/**
 * A few words that nobody has to review yet, to notice one that was forgotten. The word
 * not seen for the longest time is twice as likely as the one seen last, with even steps
 * in between.
 */
export function chooseWellKnown(
  cards: CardOutline[],
  now: Date,
  only?: Skill,
  random: () => number = Math.random,
): { id: number; skill: Skill }[] {
  const words = cards
    .filter(
      (card) =>
        (levelOfCard(card.directions, only) ?? 0) >= WELL_KNOWN_LEVEL &&
        canBePracticed(card.directions, now) &&
        differenceInHours(now, lastSeen(card)) >= HOURS_UNSEEN,
    )
    .flatMap((card) => {
      const skill = longestUnseen(card, only)
      return skill ? { id: card.id, skill, at: lastSeen(card) } : []
    })
    .toSorted((a, b) => b.at - a.at)
  const steps = Math.max(1, words.length - 1)
  let left = words.map(({ id, skill }, index) => ({
    word: { id, skill },
    weight: 1 + index / steps,
  }))
  const chosen: { id: number; skill: Skill }[] = []
  while (left.length && chosen.length < WORDS) {
    const picked = pickWeighted(left, ({ weight }) => weight, random)
    chosen.push(picked.word)
    left = left.filter((other) => other !== picked)
  }
  return chosen
}
