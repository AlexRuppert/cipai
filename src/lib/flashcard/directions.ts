import type { CardDirection, FsrsState } from '@/server/db/schema'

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

export const SKILL_NAMES = ['Read', 'Speak', 'Listen'] as const
export type Skill = (typeof SKILL_NAMES)[number]

/** Skills in display order, with the directions that share their prompt. */
export const SKILLS: {
  name: Skill
  directions: CardDirection[]
}[] = [
  { name: 'Read', directions: ['hanzi_to_meaning', 'hanzi_to_pinyin'] },
  { name: 'Speak', directions: ['meaning_to_hanzi', 'meaning_to_pinyin'] },
  { name: 'Listen', directions: ['pinyin_to_meaning'] },
]

export const skillOf = (direction: CardDirection): Skill =>
  SKILLS.find(({ directions }) => directions.includes(direction))!.name

export interface Progress {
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

/** All skills are turned off: the word stays in the library but never comes up. */
export const isExcluded = (all: Pick<Progress, 'isActive'>[]) =>
  !all.some(({ isActive }) => isActive)

/** The directions of a card that come up in reviews, of one skill or of all. */
export function inPractice<T extends Progress>(all: T[], skill?: Skill): T[] {
  const wanted = SKILLS.find(({ name }) => name === skill)?.directions
  return all.filter(
    (d) =>
      d.isActive &&
      (!wanted || wanted.includes(d.direction)) &&
      !isLocked(d, all),
  )
}

/** Those that say how well the word is known: an excluded word keeps what was learned. */
export const counted = <T extends Progress>(all: T[], skill?: Skill): T[] =>
  !skill && isExcluded(all) ? all : inPractice(all, skill)

/** Whether a word was never reviewed, and is not excluded from review. */
export const isNewWord = (
  directions: Pick<Progress, 'reps' | 'isActive'>[],
): boolean =>
  directions.every(({ reps }) => reps === 0) &&
  directions.some(({ isActive }) => isActive)
