import { indexOfDay, shiftDay, weekday, type Calendar } from './days'
import {
  followKnownWords,
  isKnown,
  knownChanges,
  type Answer,
  type ReviewedDirection,
} from './statistics'
import { knowledgeLevel, LEVEL_NAMES } from '../flashcard/knowledge'

interface Word {
  id: number
  charText: string
}

export const MILESTONE_KINDS = ['words', 'characters', 'strong'] as const
export type MilestoneKind = (typeof MILESTONE_KINDS)[number]

const COUNTS = [
  1, 10, 25, 50, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3000,
  4000, 5000,
]
/** One character is not worth a milestone next to the first word. */
const CHARACTER_COUNTS = COUNTS.slice(1)

export interface Milestone {
  kind: MilestoneKind
  /**
   * The most words there ever were at the same time, or all characters that were ever in a
   * known word; forgetting does not lower it.
   */
  best: number
  reached: { count: number; at: Date } | null
  next: number | null
}

const isStrong = (stability: number) =>
  knowledgeLevel({ reps: 1, stability }) === LEVEL_NAMES.length - 1

const hanzi = (text: string) => new Set(text.match(/\p{Script=Han}/gu))

/** The time at index n is when more than n words, or characters, were known at last. */
function recordTimes(
  words: Word[],
  directions: ReviewedDirection[],
  answers: Answer[],
  reaches: (stability: number) => boolean,
): { words: string[]; characters: string[] } {
  const texts = new Map(words.map(({ id, charText }) => [id, charText]))
  const known = new Set<number>()
  const characters = new Set<string>()
  const times = { words: [] as string[], characters: [] as string[] }
  const follow = followKnownWords()
  const changes = knownChanges(directions, answers, reaches)
  changes.forEach((change, i) => {
    const { cardId, at } = change
    const difference = follow(change)
    if (difference > 0) known.add(cardId)
    if (difference < 0) known.delete(cardId)
    // The answers of one prompt have the same time. Between them, a word could seem known.
    if (changes[i + 1]?.at === at) return
    for (let j = i; changes[j]?.at === at; j--) {
      const { cardId } = changes[j]!
      if (!known.has(cardId)) continue
      for (const char of hanzi(texts.get(cardId) ?? '')) characters.add(char)
    }
    while (times.words.length < known.size) times.words.push(at)
    while (times.characters.length < characters.size) times.characters.push(at)
  })
  return times
}

function toMilestone(
  kind: MilestoneKind,
  times: string[],
  counts: number[],
): Milestone {
  const best = times.length
  const count = counts.findLast((n) => n <= best)
  return {
    kind,
    best,
    reached: count ? { count, at: new Date(times[count - 1]!) } : null,
    next: counts.find((n) => n > best) ?? null,
  }
}

/** What the user has been able to do so far, calculated from the history alone. */
export function findMilestones(
  words: Word[],
  directions: ReviewedDirection[],
  answers: Answer[],
): Milestone[] {
  const known = recordTimes(words, directions, answers, isKnown)
  const strong = recordTimes(words, directions, answers, isStrong)
  return [
    toMilestone('words', known.words, COUNTS),
    toMilestone('characters', known.characters, CHARACTER_COUNTS),
    toMilestone('strong', strong.words, COUNTS),
  ]
}

/** On how many days something was reviewed, since Monday and ever. */
export function countDaysLearned(
  answers: Pick<Answer, 'reviewedAt'>[],
  { dayOf, days }: Calendar,
  now: Date,
): { thisWeek: number; ever: number } {
  const first = answers.reduce(
    (min, { reviewedAt }) => (reviewedAt < min ? reviewedAt : min),
    now.toISOString(),
  )
  const today = dayOf(now)
  const calendar = days(dayOf(new Date(first)), today)
  const starts = calendar.map(({ start }) => start.toISOString())
  const learned = new Set(
    answers.map(({ reviewedAt }) => indexOfDay(starts, reviewedAt)),
  )
  const monday = shiftDay(today, -weekday(today))
  return {
    thisWeek: [...learned].filter((i) => calendar[i]!.day >= monday).length,
    ever: learned.size,
  }
}

export interface SharedCharacter {
  char: string
  /** Some of the words with it. */
  words: string[]
  count: number
}

/** With fewer words, a character says little about the library. */
const WORDS_TO_SHARE = 3
const WORDS_SHOWN = 6
/** The most frequent ones take turns. */
const CHARACTERS_IN_TURN = 14

/** A character that connects words of the library, another one each day. */
export function sharedCharacter(
  words: Word[],
  day: string,
): SharedCharacter | null {
  const byChar = new Map<string, string[]>()
  for (const { charText } of words) {
    for (const char of hanzi(charText)) {
      byChar.set(char, [...(byChar.get(char) ?? []), charText])
    }
  }
  const shared = [...byChar]
    .filter(([, list]) => list.length >= WORDS_TO_SHARE)
    .toSorted(
      ([a, x], [b, y]) => y.length - x.length || (a < b ? -1 : a > b ? 1 : 0),
    )
    .slice(0, CHARACTERS_IN_TURN)
  const turn = Math.floor(Date.parse(day) / 86_400_000)
  const chosen = shared[turn % shared.length]
  if (!chosen) return null
  const [char, list] = chosen
  // words rather than whole sentences
  const shortest = list.toSorted((a, b) => a.length - b.length)
  return { char, words: shortest.slice(0, WORDS_SHOWN), count: list.length }
}
