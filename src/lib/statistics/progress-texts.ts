import { count } from './texts'
import type { Milestone, MilestoneKind } from './progress'

export function describeMilestone(kind: MilestoneKind, n: number): string {
  if (kind === 'characters') return `${n} different characters`
  if (kind === 'strong')
    return n === 1 ? 'Your first word at Strong' : `${n} words at Strong`
  return n === 1 ? 'The first word you know' : `${n} words you know`
}

/** Never says what is missing: a week that is not full is not a failure. */
export function describeWeek(learned: number, planned: number): string {
  if (!planned) return `${count(learned, 'day')} this week`
  if (learned >= planned)
    return learned === 1
      ? 'Your day for this week is done'
      : `Your ${planned === 1 ? 'day' : `${planned} days`} for this week ${planned === 1 ? 'is' : 'are'} done`
  return learned === 0
    ? `A new week: ${count(planned, 'day')}, whenever they suit you`
    : `${learned} of ${count(planned, 'day')} this week`
}

/** The most a kind says about how much was learned. */
const BY_WEIGHT: MilestoneKind[] = ['strong', 'words', 'characters']

/**
 * The one worth telling of those reached with an answer since the given time, all by the
 * clock of the server. The statistics list the others.
 */
export function bestReachedSince(milestones: Milestone[], since: Date) {
  const [best] = milestones
    .flatMap(({ kind, reached }) =>
      reached && reached.at >= since ? [{ kind, count: reached.count }] : [],
    )
    .toSorted((a, b) => BY_WEIGHT.indexOf(a.kind) - BY_WEIGHT.indexOf(b.kind))
  return best ? describeMilestone(best.kind, best.count) : null
}
