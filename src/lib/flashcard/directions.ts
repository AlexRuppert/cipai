import type { CardDirection, FsrsState } from '@/server/db/schema'
import { differenceInDays } from 'date-fns'

interface Side {
  name: string
  /** One character that stands for this side in small icons. */
  symbol: string
}

const HANZI: Side = { name: 'Hanzi', symbol: '大' }
const MEANING: Side = { name: 'Meaning', symbol: 'M' }
const PINYIN: Side = { name: 'Pinyin', symbol: 'à' }

export const DIRECTIONS: Record<CardDirection, { prompt: Side; answer: Side }> =
  {
    hanzi_to_meaning: { prompt: HANZI, answer: MEANING },
    hanzi_to_pinyin: { prompt: HANZI, answer: PINYIN },
    meaning_to_hanzi: { prompt: MEANING, answer: HANZI },
    meaning_to_pinyin: { prompt: MEANING, answer: PINYIN },
    pinyin_to_meaning: { prompt: PINYIN, answer: MEANING },
  }

export type Skill = 'Read' | 'Speak' | 'Listen'

/** Skills in display order, with the directions that share their prompt. */
export const SKILLS: {
  name: Skill
  directions: CardDirection[]
}[] = [
  { name: 'Read', directions: ['hanzi_to_meaning', 'hanzi_to_pinyin'] },
  { name: 'Speak', directions: ['meaning_to_hanzi', 'meaning_to_pinyin'] },
  { name: 'Listen', directions: ['pinyin_to_meaning'] },
]

interface Progress {
  direction: CardDirection
  isActive: boolean
  reps: number
  state: FsrsState
}

const READ = new Set<CardDirection>(SKILLS[0].directions)

/**
 * A new word starts with Read. Speak and Listen are locked until every Read answer that
 * is turned on has been learned once; forgetting it later locks nothing again.
 * `all` are the directions of the same card.
 */
export function isLocked(direction: Progress, all: Progress[]): boolean {
  if (READ.has(direction.direction) || direction.reps > 0) return false
  return all.some(
    (d) =>
      READ.has(d.direction) &&
      d.isActive &&
      (d.state === 'new' || d.state === 'learning'),
  )
}

/** Full days until a date; negative when it has passed. */
export function dueInDays(due: Date, now = new Date()): number {
  return differenceInDays(due, now)
}
