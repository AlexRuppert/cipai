import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { differenceInDays } from 'date-fns'
import { inPractice, SKILL_NAMES, type Skill } from './directions'
import { levelOf, OFTEN_FORGOTTEN } from './filter'
import type { Session } from './session'

type Card = FlashcardDto.Output.Get

export interface Highlights {
  /**
   * Words at a higher level than before, the best known first. After them those where only
   * one skill moved, because another one holds the word back.
   */
  moved: { id: number; charText: string; skill?: Skill; level: number }[]
  /** One more thing that went well: a hard word, or else one that was kept for long. */
  note: string | null
}

/** From this gap on it is worth telling that a word was still known. */
const LONG_GAP_DAYS = 30

/** From this pause on, a session starts with a welcome. */
const AWAY_DAYS = 14

export const isBackAfterPause = (lastAnswer: Date | null, now: Date) =>
  !!lastAnswer && differenceInDays(now, lastAnswer) >= AWAY_DAYS

/** The new level of the word or of one skill, if it is higher. */
function higherLevel(before: Card, after: Card, skill?: Skill): number | null {
  const from = levelOf(inPractice(before.directions, skill))
  const to = levelOf(inPractice(after.directions, skill))
  // the first review always moves it, so that is no news
  return from > 0 && to > from ? to : null
}

function findMove(before: Card, after: Card): Highlights['moved'] {
  const word = { id: after.id, charText: after.phrase.charText }
  const level = higherLevel(before, after)
  if (level) return [{ ...word, level }]
  return SKILL_NAMES.flatMap((skill) => {
    const level = higherLevel(before, after, skill)
    return level ? [{ ...word, skill, level }] : []
  })
    .toSorted((a, b) => b.level - a.level)
    .slice(0, 1)
}

const lastReview = ({ directions }: Card) =>
  Math.max(0, ...directions.map((d) => d.lastReview?.getTime() ?? 0))

/** How each word was before the session and is after its last saved answer. */
function findWords({ done }: Session) {
  const words = new Map<
    number,
    {
      before: Card
      after: Card
      /** When the first answer of the session was saved. */
      at: number
      isForgotten: boolean
      /** An answer that was learned and due was still known. */
      isRemembered: boolean
      timesForgotten: number
    }
  >()
  for (const { step, ratings, saved } of done) {
    if (!saved) continue
    const { flashcard } = step.item
    const known = words.get(flashcard.id)
    const before = known?.before ?? flashcard
    const at = known?.at ?? lastReview(saved)
    // only what was learned and due shows that it is remembered now
    const remembered = before.directions.filter(
      ({ direction, state, due }) =>
        ratings[direction] && state === 'reviewing' && due.getTime() <= at,
    )
    words.set(flashcard.id, {
      before,
      after: saved,
      at,
      isForgotten:
        !!known?.isForgotten || Object.values(ratings).includes('again'),
      isRemembered: !!known?.isRemembered || remembered.length > 0,
      timesForgotten: Math.max(
        known?.timesForgotten ?? 0,
        ...remembered.map(({ lapses }) => lapses),
      ),
    })
  }
  return [...words.values()]
}

/** What truly got better in a session. Empty if nothing did, and never about losses. */
export function findHighlights(session: Session): Highlights {
  const words = findWords(session)
  const moved = words
    .flatMap(({ before, after }) => findMove(before, after))
    .toSorted(
      (a, b) => Number(!!a.skill) - Number(!!b.skill) || b.level - a.level,
    )

  const remembered = words.filter((w) => w.isRemembered && !w.isForgotten)
  const [comeback] = remembered
    .filter(({ timesForgotten }) => timesForgotten >= OFTEN_FORGOTTEN)
    .toSorted((a, b) => b.timesForgotten - a.timesForgotten)
  if (comeback) {
    const { after, timesForgotten } = comeback
    const note = `You forgot ${after.phrase.charText} ${timesForgotten} times before. This time you knew it.`
    return { moved, note }
  }

  const kept = remembered
    .map(({ before, after, at }) => ({
      charText: after.phrase.charText,
      days: lastReview(before) && differenceInDays(at, lastReview(before)),
    }))
    .filter(({ days }) => days >= LONG_GAP_DAYS)
    .toSorted((a, b) => b.days - a.days)
  const [longest] = kept
  if (!longest) return { moved, note: null }
  return {
    moved,
    note:
      kept.length === 1
        ? `You still knew ${longest.charText} after ${longest.days} days.`
        : `You still knew ${kept.length} words after a month or longer, ${longest.charText} even after ${longest.days} days.`,
  }
}

/** When the first answer of the session was saved, by the clock of the server. */
export function firstSavedAt(session: Session): Date | null {
  const times = findWords(session).map(({ at }) => at)
  return times.length ? new Date(Math.min(...times)) : null
}
