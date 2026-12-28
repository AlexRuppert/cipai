import { FlashcardsApi } from '@/lib/api/flashcards'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { offeredMinutes, SESSION_MINUTES } from '@/lib/settings/user-settings'
import { loadUserSettings, userSettings } from '@/stores/user-settings'
import { DIFFICULT } from './filter'
import { isBackAfterPause } from './highlights'
import { createPractice, wordsPerPractice } from './practice'
import { inPractice, isNewWord } from './directions'
import { triesFor } from './introduction'
import {
  buildSession,
  MAX_INTRODUCED,
  newWordsIn,
  PROMPTS_OF_NEW_WORDS,
  promptsPerSession,
  type ReviewItem,
} from './review'
import { createSession, type Session } from './session'
import type { SessionPlan } from './session-plan'

export interface LoadedSession {
  session: Session
  /** Due prompts of the plan that are left for another session. */
  waiting: number
  /** New words of the plan that are left for another session. */
  newWords: number
  /** The rest is for the end of a session, so it is zero while there is one to do. */
  dueOverall: number
  toPractice: number
  /** The same with another length; only if the length makes a difference. */
  resize?: (
    minutes: number,
  ) => Pick<LoadedSession, 'session' | 'waiting' | 'newWords'>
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
  { only, isLearning }: SessionPlan,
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
  const isLimited = !!only || !!isLearning
  const early = isOnlyCount ? loadOthers(isLimited) : null
  const [due, wellKnown] = await Promise.all([
    FlashcardsApi.getScheduledFlashcards(days, only),
    withWellKnown ? loadWellKnown(only) : undefined,
    loadUserSettings(),
  ])
  if (!due) return null
  const cards = isLearning
    ? due.items.filter(({ directions }) => isNewWord(directions))
    : due.items
  const choose = (limit: number) =>
    buildSession(cards, due.now, days, limit, only?.skill)
  const allNew = newWordsIn(choose(Infinity).items).length
  const longest = isLearning
    ? PROMPTS_OF_NEW_WORDS
    : promptsPerSession(SESSION_MINUTES.at(-1)!)
  // for the longest session, so that another length needs no further request
  const introduce = await loadIntroductions(
    isOnlyCount ? [] : choose(longest).items,
  )
  const build = (limit: number) => {
    const { items, waiting } = choose(limit)
    return {
      session: createSession(
        items.map(introduce),
        // nothing else could make room for what has to be repeated
        isLearning ? undefined : limit,
        triesFor,
      ),
      waiting,
      newWords: allNew - newWordsIn(items).length,
    }
  }
  const resize = (minutes: number) => build(promptsPerSession(minutes))
  const { session, waiting, newWords } = isOnlyCount
    ? build(0)
    : isLearning
      ? build(longest)
      : resize(minutes ?? sessionMinutes())
  const others = session.steps.length
    ? { dueOverall: 0, toPractice: 0 }
    : await (early ?? loadOthers(isLimited))
  return {
    session,
    waiting,
    newWords,
    wellKnown,
    ...(!isLearning && resize(SESSION_MINUTES[0]!).waiting > 0 && { resize }),
    ...others,
    // a word that was never answered is due at once
    hasNoWords: !only && !due.items.length && !due.lastAnswer,
    isBack: isBackAfterPause(due.lastAnswer, due.now),
    ...(!only && days === 0 && { dueCards: due.items }),
  }
}

/** Loads what helps to get to know the new words among these, and returns how to add it. */
async function loadIntroductions(
  items: ReviewItem[],
): Promise<(item: ReviewItem) => ReviewItem> {
  const ids = newWordsIn(items).slice(0, MAX_INTRODUCED)
  if (!ids.length) return (item) => item
  const loaded = await FlashcardsApi.getIntroductions(ids)
  const byId = new Map(loaded.map((found) => [found.id, found]))
  return (item) => ({ ...item, introduction: byId.get(item.flashcard.id) })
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
    newWords: 0,
    dueOverall: 0,
    toPractice: page.total - skip - page.items.length,
  }
}
