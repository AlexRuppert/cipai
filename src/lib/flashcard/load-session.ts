import { FlashcardsApi } from '@/lib/api/flashcards'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { offeredMinutes, SESSION_MINUTES } from '@/lib/settings/user-settings'
import { loadUserSettings, userSettings } from '@/stores/user-settings'
import { DIFFICULT } from './filter'
import { isBackAfterPause } from './highlights'
import {
  createPractice,
  createQuestionPractice,
  drawWords,
  poolSize,
  toPracticeItem,
  wordsPerPractice,
  type PracticeStyle,
} from './practice'
import { inPractice, isNewWord } from './directions'
import { guessFor, triesFor } from './introduction'
import { patiently } from '@/lib/patience'
import { hasChineseVoice } from '@/lib/speech/tts'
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
  /** Asks the same words of a practice in another way. */
  restyle?: (
    style: PracticeStyle,
  ) => Promise<Pick<LoadedSession, 'session' | 'toPractice'> | null>
  /** Words that are not due, to add at the end. */
  wellKnown?: ReviewItem[]
  /** All cards with something due, if they were loaded. */
  dueCards?: FlashcardDto.Output.Get[]
  /** The user has no words, or all that were never reviewed are excluded. */
  hasNoWords?: boolean
  /** The user has not learned for a while. */
  isBack?: boolean
  /** There is no connection, so the words are those that this device kept. */
  isOffline?: boolean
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
  // messages about each of them would only repeat that there is no connection
  const hasConnection = navigator.onLine !== false
  const early = isOnlyCount && hasConnection ? loadOthers(isLimited) : null
  const more = withWellKnown && hasConnection ? loadWellKnown(only) : undefined
  const [due] = await Promise.all([
    FlashcardsApi.getDue(days, only),
    hasConnection && patiently(loadUserSettings()),
  ])
  if (!due) return null
  const { isOffline } = due
  const wellKnown = isOffline ? undefined : await more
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
  const introduced = isOnlyCount ? [] : newWordsIn(choose(longest).items)
  const [introduce, canHear] = await Promise.all([
    isOffline
      ? introduceWith(due.introductions)
      : loadIntroductions(introduced),
    introduced.length > 0 && canAskBySound(),
  ])
  const build = (limit: number) => {
    const { items, waiting } = choose(limit)
    return {
      session: createSession(
        items.map(introduce),
        // nothing else could make room for what has to be repeated
        isLearning ? undefined : limit,
        (item) => triesFor(item, { canHear }),
        { guessFor, hasMatch: isLearning },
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
  const others =
    session.steps.length || isOffline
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
    isOffline,
    // to choose from, which needs a connection
    ...(!only && days === 0 && { dueCards: isOffline ? [] : due.items }),
  }
}

/** Someone who reads instead of listening cannot or does not want to hear a word now. */
const canAskBySound = async () =>
  !userSettings.value.listenWithPinyin && (await hasChineseVoice('review'))

const introduceWith = (loaded: FlashcardDto.Output.Introductions) => {
  const byId = new Map(loaded.map((found) => [found.id, found]))
  return (item: ReviewItem): ReviewItem => ({
    ...item,
    introduction: byId.get(item.flashcard.id),
  })
}

/** Loads what helps to ask about these words, and returns how to add it. */
async function loadIntroductions(
  words: number[],
  isPractice = false,
): Promise<(item: ReviewItem) => ReviewItem> {
  const ids = words.slice(0, MAX_INTRODUCED)
  if (!ids.length) return (item) => item
  return introduceWith(
    await FlashcardsApi.getIntroductions({ ids, isPractice }),
  )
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

/** The next words to practice, without those seen in earlier rounds. Null if it failed. */
export async function loadPractice(
  { only, sort }: SessionPlan,
  seen: ReadonlySet<number>,
): Promise<LoadedSession | null> {
  await loadUserSettings()
  const countFor = (style: PracticeStyle) =>
    wordsPerPractice(sessionMinutes(), style)
  // enough for both styles, so that a change keeps the words
  const most = Math.max(countFor('questions'), countFor('judge'))
  const page = await FlashcardsApi.getPractice({
    ...(only ?? DIFFICULT),
    sort,
    limit: poolSize(most, seen.size),
  })
  if (!page) return null
  const words = drawWords(page.items, seen, most)
  const isSeen = page.items.filter(({ id }) => seen.has(id)).length

  let introduce: ((item: ReviewItem) => ReviewItem) | null = null
  const restyle = async (style: PracticeStyle) => {
    const chosen = words.slice(0, countFor(style))
    const toPractice = page.total - isSeen - chosen.length
    if (style === 'judge')
      return { session: createPractice(chosen), toPractice }
    const [loaded, canHear] = await Promise.all([
      introduce ??
        loadIntroductions(
          words.map(({ id }) => id),
          true,
        ),
      canAskBySound(),
    ])
    introduce = loaded
    const items = chosen.map((card) => loaded(toPracticeItem(card)))
    // without anything to choose from, most words could not be asked
    if (items.length && items.every(({ introduction }) => !introduction))
      return null
    return { session: createQuestionPractice(items, { canHear }), toPractice }
  }
  const first = await restyle(userSettings.value.practiceStyle)
  if (!first) return null
  return { waiting: 0, newWords: 0, dueOverall: 0, ...first, restyle }
}
