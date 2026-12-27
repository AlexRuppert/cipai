import { FlashcardsApi } from '@/lib/api/flashcards'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { offeredMinutes, SESSION_MINUTES } from '@/lib/settings/user-settings'
import { loadUserSettings, userSettings } from '@/stores/user-settings'
import { DIFFICULT } from './filter'
import { isBackAfterPause } from './highlights'
import { createPractice, wordsPerPractice } from './practice'
import { inPractice } from './directions'
import { buildSession, promptsPerSession, type ReviewItem } from './review'
import { createSession, type Session } from './session'
import type { SessionPlan } from './session-plan'

export interface LoadedSession {
  session: Session
  /** Due prompts of the plan that are left for another session. */
  waiting: number
  /** The rest is for the end of a session, so it is zero while there is one to do. */
  dueOverall: number
  toPractice: number
  /** The same with another length; only if the length makes a difference. */
  resize?: (minutes: number) => Pick<LoadedSession, 'session' | 'waiting'>
  /** Words that are not due, to add at the end. */
  wellKnown?: ReviewItem[]
  /** All cards with something due, if they were loaded. */
  dueCards?: FlashcardDto.Output.Get[]
  /** The user has no words, or all that were never reviewed are excluded. */
  hasNoWords?: boolean
  /** The user has not learned for a while. */
  isBack?: boolean
}

export const sessionMinutes = () =>
  offeredMinutes(userSettings.value.sessionMinutes)

/** What is due within the given days, or only how much. Null if it could not be loaded. */
export async function loadDue(
  { only }: SessionPlan,
  {
    days = 0,
    minutes,
    isOnlyCount = false,
    withWellKnown = false,
  }: {
    days?: number
    /** Instead of the length in the settings. */
    minutes?: number | null
    isOnlyCount?: boolean
    withWellKnown?: boolean
  } = {},
): Promise<LoadedSession | null> {
  const early = isOnlyCount ? loadOthers(!!only) : null
  const [due, wellKnown] = await Promise.all([
    FlashcardsApi.getScheduledFlashcards(days, only),
    withWellKnown ? loadWellKnown(only) : undefined,
    loadUserSettings(),
  ])
  if (!due) return null
  const build = (limit: number) => {
    const { items, waiting } = buildSession(
      due.items,
      due.now,
      days,
      limit,
      only?.skill,
    )
    return { session: createSession(items, limit), waiting }
  }
  const resize = (minutes: number) => build(promptsPerSession(minutes))
  const { session, waiting } = isOnlyCount
    ? build(0)
    : resize(minutes ?? sessionMinutes())
  const others = session.steps.length
    ? { dueOverall: 0, toPractice: 0 }
    : await (early ?? loadOthers(!!only))
  return {
    session,
    waiting,
    wellKnown,
    ...(resize(SESSION_MINUTES[0]!).waiting > 0 && { resize }),
    ...others,
    // a word that was never answered is due at once
    hasNoWords: !only && !due.items.length && !due.lastAnswer,
    isBack: isBackAfterPause(due.lastAnswer, due.now),
    ...(!only && days === 0 && { dueCards: due.items }),
  }
}

async function loadWellKnown(
  only: SessionPlan['only'] = {},
): Promise<ReviewItem[]> {
  const words = await FlashcardsApi.getWellKnown(only)
  return words.map(({ skill, flashcard }) => ({
    flashcard,
    skill,
    directions: inPractice(flashcard.directions, skill),
    isNewWord: false,
  }))
}

/** What else the end of a session offers; nothing if it cannot be loaded. */
async function loadOthers(isLimited: boolean) {
  const [due, practice] = await Promise.all([
    isLimited
      ? FlashcardsApi.getScheduledFlashcards(0, { intervals: false })
      : null,
    FlashcardsApi.getPractice({ ...DIFFICULT, limit: 1 }),
  ])
  return {
    dueOverall: due ? buildSession(due.items, due.now, 0, 0).waiting : 0,
    toPractice: practice?.total ?? 0,
  }
}

/** The next words to practice after those of earlier rounds. Null if it failed. */
export async function loadPractice(
  { only }: SessionPlan,
  skip: number,
): Promise<LoadedSession | null> {
  await loadUserSettings()
  const page = await FlashcardsApi.getPractice({
    ...(only ?? DIFFICULT),
    offset: skip,
    limit: wordsPerPractice(sessionMinutes()),
  })
  if (!page) return null
  return {
    session: createPractice(page.items),
    waiting: 0,
    dueOverall: 0,
    toPractice: page.total - skip - page.items.length,
  }
}
