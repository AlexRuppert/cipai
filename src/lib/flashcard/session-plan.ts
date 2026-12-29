import { arrangeLists, type NamedList } from '../word-lists/word-lists'
import { HSK_LEVELS, type CardFilter, type Sort } from './filter'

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

/** The HSK levels that cards have, with the number of cards of each, lowest first. */
export function countHsk(
  cards: { phrase: { hsk: number } }[],
): { level: number; count: number }[] {
  return HSK_LEVELS.map((level) => ({
    level,
    count: cards.filter(({ phrase }) => phrase.hsk === level).length,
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
