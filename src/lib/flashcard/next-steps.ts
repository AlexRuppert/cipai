import { count } from '../count'
/** How far ahead the user may continue once everything due is done. */
export const CONTINUE_DAYS = 2

export interface SessionEnd {
  hasFailed: boolean
  isPractice: boolean
  /** Only new words were asked, which `isLimited` includes. */
  isLearning: boolean
  /** Only some words were asked. */
  isLimited: boolean
  /** There was nothing to ask. */
  isEmpty: boolean
  /** The user has no words, or all that were never reviewed are excluded. */
  hasNoWords?: boolean
  /** Prompts due within `days` in the chosen words, for the next session. */
  waiting: number
  /** Words never reviewed among them. */
  newWords: number
  /** How far ahead the finished session looked. */
  days: number
  /** Prompts due now in the whole library. */
  dueOverall: number
  /** Words that extra practice would help with, or that are left to practice. */
  toPractice: number
  /** Words that are not due and can be added to this session. */
  wellKnown: number
  /** Pairs that the user confuses. */
  mixUps: number
  /** Without a connection, only what this device kept can go on. */
  isOffline?: boolean
}

export interface NextStep {
  kind:
    | 'retry'
    | 'session'
    | 'well-known'
    | 'ahead'
    | 'all'
    | 'learn'
    | 'practice'
    | 'untangle'
    | 'mixed'
    | 'library'
    | 'search'
  label: string
}

const words = (n: number) => count(n, 'word')

function describe(end: SessionEnd): string {
  const { isLimited, waiting, days, dueOverall } = end
  if (end.hasFailed)
    return end.isPractice
      ? 'The words could not be loaded.'
      : 'What is due could not be loaded.'
  if (end.isPractice) {
    if (end.toPractice > 0) return `Left to practice: ${words(end.toPractice)}`
    return end.isEmpty
      ? 'Nothing to practice now. Words that are due now or soon are left out, because their review comes first.'
      : 'That was all there is to practice.'
  }
  if (end.isLearning) {
    if (end.newWords > 0) return `New words left: ${end.newWords}`
    const none = end.isEmpty
      ? 'There are no new words to learn.'
      : 'These were all new words.'
    return dueOverall > 0 ? `${none} Due in all words: ${dueOverall}` : none
  }
  if (!isLimited) {
    if (waiting > 0) return `Still due: ${waiting}`
    return days === 0
      ? 'Nothing is due now.'
      : `Nothing is due in the next ${days} days.`
  }
  if (waiting > 0)
    return `Still due: ${waiting} in these words, ${dueOverall} in all words`
  const none =
    days === 0
      ? 'Nothing is due now in these words.'
      : `Nothing is due in these words in the next ${days} days.`
  return dueOverall > 0 ? `${none} Due in all words: ${dueOverall}` : none
}

/**
 * What the end of a session says and offers, with the way out always last. More to do is
 * offered only once nothing is due, so that there is one obvious next step.
 */
export function nextSteps(end: SessionEnd): {
  text: string
  steps: NextStep[]
  main: NextStep['kind']
} {
  const { waiting, days, toPractice } = end
  if (end.hasNoWords && !end.hasFailed)
    return {
      text: 'You have no words to review.',
      steps: [{ kind: 'search', label: 'Find words to add' }],
      main: 'search',
    }

  const steps: NextStep[] = []
  if (end.hasFailed) steps.push({ kind: 'retry', label: 'Try again' })
  else if (end.isPractice) {
    if (toPractice > 0)
      steps.push({ kind: 'practice', label: 'Keep practicing' })
  } else if (end.isLearning) {
    if (end.newWords > 0)
      steps.push({ kind: 'session', label: 'Learn more new words' })
    if (end.dueOverall > waiting)
      steps.push({ kind: 'all', label: 'Review all words' })
    if (end.newWords === 0)
      steps.push({ kind: 'search', label: 'Find words to add' })
  } else {
    if (waiting > 0)
      steps.push({ kind: 'session', label: 'Start another session' })
    if (end.isLimited && end.dueOverall > waiting)
      steps.push({ kind: 'all', label: 'Review all words' })
  }
  const main = steps.at(0)?.kind ?? 'library'
  // they wait behind the reviews, so this is the way to them for who wants to go on
  if (end.newWords > 0 && !end.isLearning && !end.hasFailed)
    steps.push({ kind: 'learn', label: `Learn new words (${end.newWords})` })

  if (end.wellKnown > 0 && !end.isPractice && !end.hasFailed)
    steps.push({
      kind: 'well-known',
      label: `Add ${count(end.wellKnown, 'well-known word')}`,
    })
  if (main === 'library' && !end.isPractice) {
    if (days === 0)
      steps.push({
        kind: 'ahead',
        label: `Continue with the next ${CONTINUE_DAYS} days`,
      })
    if (toPractice > 0)
      steps.push({
        kind: 'practice',
        label: `Practice words you often forget (${toPractice})`,
      })
    if (end.mixUps > 0 && !end.isOffline)
      steps.push({
        kind: 'untangle',
        label: `Untangle mix-ups (${end.mixUps})`,
      })
    if (!end.isOffline) steps.push({ kind: 'mixed', label: 'AI exercises' })
  }
  steps.push({ kind: 'library', label: 'Back to Library' })
  return { text: describe(end), steps, main }
}
