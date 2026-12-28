import type { FlashcardDirectionsDto } from '@/server/api/fsrs/fsrs.schema'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import type { CardDirection } from '@/server/db/schema'
import { addDays, addHours, startOfDay } from 'date-fns'
import { isLocked, SKILLS, type Skill } from './directions'
import type { Introduction } from './introduction'

type Direction = FlashcardDirectionsDto.Output.Get

export type ReviewRating = FlashcardDirectionsDto.Input.Review['rating']

/** One prompt of one card, with the answers to rate. */
export interface ReviewItem {
  flashcard: FlashcardDto.Output.Get
  skill: Skill
  directions: Direction[]
  /** The user has never reviewed this word in any direction. */
  isNewWord: boolean
  /** For the first look and the tries of a new word, if it could be loaded. */
  introduction?: Introduction
  /** Words to tell it apart from; only in practice. */
  similar?: FlashcardDto.Output.PracticePage['items'][number]['similar']
}

/** Estimated time to answer and rate one prompt; determines how many fit in a session. */
const SECONDS_PER_PROMPT = 17

/** A first look, two to four short tries and the first recall. */
const PROMPTS_PER_NEW_WORD = 5
/** How many words a round starts that has nothing but new ones. */
const NEW_WORDS_PER_ROUND = 5
export const PROMPTS_OF_NEW_WORDS = NEW_WORDS_PER_ROUND * PROMPTS_PER_NEW_WORD
/** More than fit in the longest session. */
export const MAX_INTRODUCED = 20

export const promptsPerSession = (minutes: number) =>
  Math.max(1, Math.round((minutes * 60) / SECONDS_PER_PROMPT))

interface DuePrompt {
  due: number
  isNew: boolean
  item: ReviewItem
}

function findDuePrompts(
  flashcards: FlashcardDto.Output.Get[],
  now: Date,
  dueInDays: number,
  only?: Skill,
): DuePrompt[] {
  const dueUntil = addHours(now, dueInDays * 24)
  const tomorrow = startOfDay(addDays(now, 1))
  return (
    flashcards
      .flatMap((flashcard) =>
        SKILLS.filter(({ name }) => !only || name === only).map((skill) => {
          const directions = skill.directions.flatMap(
            (name) =>
              flashcard.directions.find(
                (d) =>
                  d.direction === name &&
                  d.isActive &&
                  !isLocked(d, flashcard.directions),
              ) ?? [],
          )
          return {
            due: Math.min(...directions.map((d) => d.due.getTime())),
            isNew: directions.every((d) => d.reps === 0),
            item: {
              flashcard,
              skill: skill.name,
              directions,
              isNewWord: flashcard.directions.every((d) => d.reps === 0),
            },
          }
        }),
      )
      .filter(({ due }) => due <= dueUntil.getTime())
      // Speak and Listen of a word whose Read was learned today, which gave them away
      .filter(({ due, isNew }) => !isNew || due < tomorrow.getTime())
      .toSorted((a, b) => a.due - b.due)
  )
}

/**
 * Every card gets its first prompt before any card gets its second: the answers of one
 * prompt would give away the next prompt of the same card.
 */
function spreadCards(prompts: DuePrompt[]): DuePrompt[] {
  const seen = new Map<number, number>()
  return prompts
    .map((prompt) => {
      const { id } = prompt.item.flashcard
      const round = seen.get(id) ?? 0
      seen.set(id, round + 1)
      return { prompt, round }
    })
    .toSorted((a, b) => a.round - b.round)
    .map(({ prompt }) => prompt)
}

/**
 * Chooses the prompts for a session from those with an answer due within the given days.
 * `now` is the server's time, because the clock of the device may differ.
 * Reviews come before new prompts, so a backlog keeps new words back. A new word
 * takes the room of several prompts, so a session starts few of them.
 */
export function buildSession(
  flashcards: FlashcardDto.Output.Get[],
  now: Date,
  dueInDays = 0,
  limit = Infinity,
  /** Asks nothing but this skill. */
  only?: Skill,
): { items: ReviewItem[]; waiting: number } {
  const due = findDuePrompts(flashcards, now, dueInDays, only)
  const byPriority = due.toSorted((a, b) => Number(a.isNew) - Number(b.isNew))
  const chosen = new Set<DuePrompt>()
  const introduced = new Set<number>()
  let room = limit
  for (const prompt of byPriority) {
    const { flashcard, isNewWord } = prompt.item
    // without Read, the first session of a new word has both Speak and Listen
    const isFirst = isNewWord && !introduced.has(flashcard.id)
    room -= isFirst ? PROMPTS_PER_NEW_WORD : 1
    introduced.add(flashcard.id)
    if (room < 0) break
    chosen.add(prompt)
  }
  return {
    items: spreadCards(due.filter((prompt) => chosen.has(prompt))).map(
      ({ item }) => item,
    ),
    waiting: due.length - chosen.size,
  }
}

/** The new words among prompts, each once. */
export const newWordsIn = (items: ReviewItem[]): number[] => [
  ...new Set(
    items.filter(({ isNewWord }) => isNewWord).map((item) => item.flashcard.id),
  ),
]

/** A short label for an interval, such as 5d, 3h or 1m. */
export function formatInterval(days: number): string {
  if (days >= 1) return `${Math.round(days)}d`
  const minutes = Math.max(1, Math.round(days * 24 * 60))
  return minutes >= 60 ? `${Math.round(minutes / 60)}h` : `${minutes}m`
}

export type SelectedRatings = Partial<Record<CardDirection, ReviewRating>>

/** What to send to the server, or null while an answer has no rating. */
export function buildRatings(
  directions: Direction[],
  selected: SelectedRatings,
): FlashcardDirectionsDto.Input.Review[] | null {
  const ratings = directions.flatMap(({ direction, reps, lastReview }) => {
    const rating = selected[direction]
    return rating ? [{ direction, rating, reps, lastReview }] : []
  })
  return ratings.length === directions.length ? ratings : null
}

/** What to send to take these ratings back, from the card as it was saved with them. */
export const buildUndo = (
  ratings: FlashcardDirectionsDto.Input.Review[],
  { directions }: FlashcardDto.Output.Get,
): FlashcardDirectionsDto.Input.Undo[] =>
  directions
    .filter((d) => ratings.some(({ direction }) => direction === d.direction))
    .map(({ direction, reps, lastReview }) => ({ direction, reps, lastReview }))
