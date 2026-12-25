import { FlashcardsApi } from '@/lib/api/flashcards'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { loadUserSettings, userSettings } from '@/stores/user-settings'
import { DIFFICULT } from './filter'
import { isBackAfterPause } from './highlights'
import { createPractice, wordsPerPractice } from './practice'
import { buildSession, promptsPerSession } from './review'
import { createSession, type Session } from './session'
import type { SessionPlan } from './session-plan'

export interface LoadedSession {
  session: Session
  /** Due prompts of the plan that are left for another session. */
  waiting: number
  /** The rest is for the end of a session, so it is zero while there is one to do. */
  dueOverall: number
  toPractice: number
  /** All cards with something due, if they were loaded. */
  dueCards?: FlashcardDto.Output.Get[]
  /** The user has no words, or all that were never reviewed are excluded. */
  hasNoWords?: boolean
  /** The user has not learned for a while. */
  isBack?: boolean
}

/** What is due within the given days, or only how much. Null if it could not be loaded. */
export async function loadDue(
  { only }: SessionPlan,
  days: number,
  isOnlyCount = false,
): Promise<LoadedSession | null> {
  const early = isOnlyCount ? loadOthers(!!only) : null
  const [due] = await Promise.all([
    FlashcardsApi.getScheduledFlashcards(days, only),
    loadUserSettings(),
  ])
  if (!due) return null
  const limit = isOnlyCount
    ? 0
    : promptsPerSession(userSettings.value.sessionMinutes)
  const { items, waiting } = buildSession(
    due.items,
    due.now,
    days,
    limit,
    only?.skill,
  )
  const others = items.length
    ? { dueOverall: 0, toPractice: 0 }
    : await (early ?? loadOthers(!!only))
  return {
    session: createSession(items, limit),
    waiting,
    ...others,
    // a word that was never answered is due at once
    hasNoWords: !only && !due.items.length && !due.lastAnswer,
    isBack: isBackAfterPause(due.lastAnswer, due.now),
    ...(!only && days === 0 && { dueCards: due.items }),
  }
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
    limit: wordsPerPractice(userSettings.value.sessionMinutes),
  })
  if (!page) return null
  return {
    session: createPractice(page.items),
    waiting: 0,
    dueOverall: 0,
    toPractice: page.total - skip - page.items.length,
  }
}
