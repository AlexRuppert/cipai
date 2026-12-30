import { arrangeLists, type NamedList } from '../word-lists/word-lists'
import { HSK_LEVELS, hskOf, type Leveled } from '../dictionary/hsk'
import type { CardFilter, Sort } from './filter'

/** What a session is about, kept in the address so that a reload does not lose it. */
export interface SessionPlan {
  /** Only these words; all without it. */
  only?: CardFilter & { phraseQuery?: string }
  /** How `only` is called on the screen, such as the names of the tags. */
  names?: string[]
  /** Extra practice, which leaves the schedule alone. */
  isPractice?: boolean
  /** Which words practice prefers; otherwise those forgotten most. */
  sort?: Sort
  /** Only new words, whatever else is due. */
  isLearning?: boolean
}

export function planPath(plan: SessionPlan): string {
  return Object.keys(plan).length
    ? `/review?plan=${encodeURIComponent(JSON.stringify(plan))}`
    : '/review'
}

/** All words if the address has no readable plan. */
export function parsePlan(querystring = ''): SessionPlan {
  try {
    const plan = JSON.parse(new URLSearchParams(querystring).get('plan') ?? '')
    return plan && typeof plan === 'object' ? plan : {}
  } catch {
    return {}
  }
}

interface Tag {
  id: number
  name: string
}

/**
 * The HSK levels that cards have, with the number of cards of each, lowest first. Words
 * that are not in the syllabus only count `withEstimates`.
 */
export function countHsk(
  cards: { phrase: Leveled }[],
  withEstimates = false,
): { level: number; count: number }[] {
  const levels = cards
    .map(({ phrase }) => hskOf(phrase))
    .filter((own) => own && (withEstimates || !own.isEstimate))
  return HSK_LEVELS.map((level) => ({
    level,
    count: levels.filter((own) => own?.level === level).length,
  })).filter(({ count }) => count > 0)
}

/**
 * The lists and sections that cards are in, each list followed by its sections, with the
 * number of cards. A list counts those of its sections too.
 */
export function countLists<T extends NamedList & { position: number }>(
  cards: { lists: NamedList[] }[],
  lists: T[],
): { list: T; count: number }[] {
  const counts = new Map<number, number>()
  for (const { lists } of cards)
    for (const id of listIdsOf(lists)) counts.set(id, (counts.get(id) ?? 0) + 1)
  return arrangeLists(lists).flatMap((list) => {
    const count = counts.get(list.id)
    return count ? [{ list, count }] : []
  })
}

/** For `matchesLists`: the lists of a card, with the list of each section. */
export const listIdsOf = (lists: NamedList[]): number[] => [
  ...new Set(
    lists.flatMap(({ id, parentId }) =>
      parentId === null ? [id] : [id, parentId],
    ),
  ),
]

/** The tags of cards, with the number of cards that have each, most first. */
export function countTags<T extends Tag>(
  cards: { tags: T[] }[],
): { tag: T; count: number }[] {
  const counts = new Map<number, { tag: T; count: number }>()
  for (const tag of cards.flatMap(({ tags }) => tags)) {
    const entry = counts.get(tag.id)
    counts.set(tag.id, { tag, count: (entry?.count ?? 0) + 1 })
  }
  return [...counts.values()].toSorted(
    (a, b) => b.count - a.count || a.tag.name.localeCompare(b.tag.name),
  )
}
