import { HSK_LEVELS, type CardFilter } from './filter'

/** What a session is about, kept in the address so that a reload does not lose it. */
export interface SessionPlan {
  /** Only these words; all without it. */
  only?: CardFilter & { phraseQuery?: string }
  /** How `only` is called on the screen, such as the names of the tags. */
  names?: string[]
  /** Extra practice, which leaves the schedule alone. */
  isPractice?: boolean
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
