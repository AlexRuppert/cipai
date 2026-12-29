import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { describe, expect, test } from 'bun:test'
import type { Try } from './introduction'
import type { ReviewItem } from './review'
import {
  addWellKnown,
  afterExclude,
  afterFailedSave,
  afterGuess,
  afterLook,
  afterMatch,
  afterRating,
  afterSave,
  afterSkip,
  afterTry,
  countSteps,
  createSession,
  summarize,
  type Session,
} from './session'

const DIRECTIONS = [
  { direction: 'hanzi_to_meaning', reps: 0, intervals: {} },
  { direction: 'hanzi_to_pinyin', reps: 0, intervals: {} },
]
const item = (id: number, isNewWord = false, skill = 'Read') =>
  ({
    flashcard: { id },
    skill,
    directions: DIRECTIONS,
    isNewWord,
  }) as unknown as ReviewItem
const show = ({ steps }: Session) =>
  steps.map((step) => `${step.kind} ${step.item.flashcard.id}`)

const NEW_WORDS = [1, 2, 3, 4, 5, 6, 7].map((id) => item(id, true))
const GOOD = { hanzi_to_meaning: 'good', hanzi_to_pinyin: 'good' } as const
const MISSED = { hanzi_to_meaning: 'good', hanzi_to_pinyin: 'again' } as const
const UPDATED = {
  id: 1,
  directions: DIRECTIONS.map((d) => ({ ...d, reps: 1 })),
} as unknown as FlashcardDto.Output.Get

describe('well-known words at the end', () => {
  const finished = afterRating(createSession([item(9)], 1), GOOD)
  const extended = addWellKnown(finished, [item(1), item(2), item(3)])

  test('continue the same session, once', () => {
    expect(show(extended)).toEqual(['recall 1', 'recall 2', 'recall 3'])
    expect(extended.done).toEqual(finished.done)
    expect([finished.isExtended, extended.isExtended]).toEqual([
      undefined,
      true,
    ])
    expect(afterRating(extended, GOOD).isExtended).toBe(true)
  })

  test('are not replaced by a forgotten one', () => {
    expect(show(afterRating(extended, MISSED))).toEqual([
      'recall 2',
      'recall 3',
      'recall 1',
    ])
  })
})

describe('getting to know a new word', () => {
  const TRIES = ['meaning', 'find', 'tones'].map(
    (kind) => ({ kind, right: '', wrong: [] }) as unknown as Try,
  )
  const start = (items: ReviewItem[], maxSteps?: number) =>
    createSession(items, maxSteps, ({ flashcard }) =>
      flashcard.id === 1 ? TRIES : [],
    )
  const OTHERS = [2, 3, 4, 5, 6, 7].map((id) => item(id))
  const placeOf = ({ steps }: Session) =>
    steps.findIndex((step) => step.item.flashcard.id === 1)
  const kindOf = (session: Session) =>
    session.steps[placeOf(session)]!.tries?.[0]?.kind
  /** Goes on until the word is shown again. */
  const goOn = (session: Session) => {
    while (placeOf(session) > 0) session = afterRating(session, GOOD)
    return session
  }

  test('tries it at growing distances before the first rating', () => {
    const many = [...OTHERS, ...OTHERS, ...OTHERS].map((other, index) => ({
      ...other,
      flashcard: { ...other.flashcard, id: 10 + index },
    }))
    let session = afterLook(start([item(1, true), ...many]), false)
    const found = [[kindOf(session), placeOf(session)]]
    for (let i = 0; i < TRIES.length; i++) {
      session = afterTry(goOn(session), true)
      found.push([kindOf(session), placeOf(session)])
    }
    expect(found).toEqual([
      ['meaning', 2],
      ['find', 3],
      ['tones', 4],
      [undefined, 5],
    ])
    expect(goOn(session).steps[0]!.kind).toBe('recall')
  })

  test('counts its steps from the start, so that the total does not change', () => {
    let session = start([item(1, true), ...OTHERS])
    const total = () => session.done.length + countSteps(session.steps)
    expect(total()).toBe(11)
    session = afterLook(session, false)
    expect(total()).toBe(11)
    session = afterTry(goOn(session), true)
    expect(total()).toBe(11)
    session = afterTry(goOn(session), false)
    expect(total()).toBe(12)
  })

  test('asks again what went wrong', () => {
    const session = goOn(afterLook(start([item(1, true), ...OTHERS]), false))
    const missed = afterTry(session, false)
    expect([kindOf(missed), placeOf(missed)]).toEqual(['meaning', 2])
    expect(missed.done.at(-1)!.ratings).toEqual({})
  })

  test('makes room for a repeated try, but not at the cost of an introduced word', () => {
    const session = goOn(
      afterLook(start([item(1, true), ...OTHERS], 11), false),
    )
    const missed = afterTry(session, false)
    expect(show(missed)).toEqual(['recall 4', 'recall 5', 'try 1', 'recall 6'])
  })

  test('skips the tries of a word that the user already knows', () => {
    const session = afterLook(start([item(1, true), ...OTHERS]), true)
    expect(show(session)[0]).toBe('recall 1')
    expect(countSteps(session.steps)).toBe(7)
  })
})

describe('a round of new words', () => {
  const ASK = { kind: 'tones', right: '', wrong: [] } as Try
  const words = [1, 2, 3, 4].map((id) => {
    const { flashcard, ...rest } = item(id, true)
    const phrase = { definitions: [`meaning ${id}`] }
    return { ...rest, flashcard: { ...flashcard, phrase } } as ReviewItem
  })
  const start = (items = words) =>
    createSession(items, undefined, () => [ASK], {
      guessFor: ({ flashcard }) => (flashcard.id === 1 ? ASK : null),
      hasMatch: true,
    })
  const total = ({ done, steps }: Session) => done.length + countSteps(steps)

  test('guesses before the first look, which then shows the answer', () => {
    const session = start()
    expect(show(session)[0]).toBe('guess 1')
    const guessed = afterGuess(session)
    expect(guessed.steps[0]).toMatchObject({ kind: 'look', isGuessed: true })
    expect(guessed.steps[0]!.tries).toEqual([ASK])
    expect(total(guessed)).toBe(total(session))
    const known = afterLook(session, true)
    expect(show(known)[0]).toBe('recall 1')
  })

  test('matches all words after the tries and before the first rating', () => {
    let session = afterGuess(start())
    const planned = total(session)
    for (let i = 0; i < 4; i++) session = afterLook(session, false)
    expect(show(session)).toEqual([
      'try 1',
      'try 2',
      'try 3',
      'try 4',
      'match 1',
    ])
    session = afterTry(session, false)
    expect(show(session).at(-1)).toBe('match 1')
    for (let i = 0; i < 4; i++) session = afterTry(session, true)
    expect(session.steps[0]!.matches).toHaveLength(4)
    expect(
      show(session)
        .slice(1)
        .every((s) => s.startsWith('recall')),
    ).toBe(true)
    // the wrong try is one more
    expect(total(session)).toBe(planned + 1)
    expect(show(afterMatch(session))).toHaveLength(4)
  })

  test('matches only words that are left and not known, at least three', () => {
    const known = afterLook(start(), true)
    const match = ({ steps }: Session) =>
      steps.find(({ kind }) => kind === 'match')?.matches?.length
    expect(match(known)).toBe(3)
    expect(match(afterExclude(afterRating(known, GOOD)))).toBeUndefined()
    expect(match(start(words.slice(0, 2)))).toBeUndefined()
    // the first look at a word that is not the first of the match
    expect(match(afterExclude(start()))).toBe(3)
  })
})

describe('a session', () => {
  test('introduces each new word once, and only new words', () => {
    const session = createSession([
      item(1, true),
      item(2),
      item(1, true, 'Speak'),
    ])
    expect(show(session)).toEqual(['look 1', 'recall 2', 'recall 1'])
    expect(countSteps(session.steps)).toBe(4)
  })

  test('asks a new word after five others', () => {
    const session = afterLook(createSession(NEW_WORDS), false)
    expect(show(session).slice(4, 7)).toEqual(['look 6', 'recall 1', 'look 7'])
  })

  test('asks a new word at the end if little else is left', () => {
    const session = afterLook(createSession([item(1, true), item(2)]), false)
    expect(show(session)).toEqual(['recall 2', 'recall 1'])
  })

  test('asks a word at once if the user already knows it', () => {
    const session = afterLook(createSession(NEW_WORDS), true)
    expect(show(session).slice(0, 2)).toEqual(['recall 1', 'look 2'])
  })

  test('repeats only the missed answers, once they are saved', () => {
    const start = createSession([item(1), item(2)])
    const { id } = start.steps[0]
    expect(show(afterRating(start, GOOD))).toEqual(['recall 2'])

    const rated = afterRating(start, MISSED)
    expect(show(rated)).toEqual(['recall 2', 'recall 1'])
    expect(rated.steps[1].waitsFor).toBe(id)
    expect(rated.steps[1].item.directions[0].intervals).toBeUndefined()

    const repeat = afterSave(rated, id, UPDATED).steps[1]
    expect(repeat.waitsFor).toBeUndefined()
    expect(repeat.id).toBe(rated.steps[1].id)
    expect(repeat.item.directions).toEqual([UPDATED.directions[1]])
  })

  test('repeats a missed word until it is right or skipped', () => {
    let session = afterRating(createSession([item(1), item(2)]), MISSED)
    expect(session.steps.map((step) => !!step.isRepeat)).toEqual([false, true])
    session = afterRating(afterRating(session, GOOD), MISSED)
    expect(show(session)).toEqual(['recall 1'])
    expect(show(afterRating(session, { hanzi_to_pinyin: 'good' }))).toEqual([])

    const skipped = afterSkip(session)
    expect(show(skipped)).toEqual([])
    expect(skipped.done).toEqual(session.done)
  })

  test('drops all that is left of an excluded word', () => {
    const session = createSession([item(1), item(2), item(1, false, 'Speak')])
    const excluded = afterExclude(session)
    expect(show(excluded)).toEqual(['recall 2'])
    expect(excluded.done).toEqual([])
    expect(show(afterExclude(excluded))).toEqual([])
  })

  test('drops prompts not shown yet for repetitions once it is full', () => {
    let session = createSession(
      [item(1), item(2), item(3), item(1, false, 'Speak')],
      4,
    )
    session = afterRating(session, MISSED)
    expect(show(session)).toEqual(['recall 2', 'recall 3', 'recall 1'])
    expect(session.steps[2].item.skill).toBe('Read')
    session = afterRating(session, MISSED)
    // word 3 stays, because nothing else is left to come in between
    expect(show(session)).toEqual(['recall 3', 'recall 1', 'recall 2'])
  })

  test('uses free room for a repetition before it drops a word', () => {
    const start = createSession([item(1), item(2)], 3)
    expect(show(afterRating(start, MISSED))).toEqual(['recall 2', 'recall 1'])
  })

  test('keeps the recall of a word that was just introduced', () => {
    let session = createSession([item(1, true), item(2), item(3), item(4)], 5)
    session = afterLook(session, false)
    expect(show(session)).toEqual([
      'recall 2',
      'recall 3',
      'recall 4',
      'recall 1',
    ])
    expect(show(afterRating(session, MISSED))).toEqual([
      'recall 3',
      'recall 1',
      'recall 2',
    ])
  })

  test('keeps the saved card with its answer, for the end of the session', () => {
    const start = createSession([item(1), item(2)])
    const rated = afterRating(start, GOOD)
    const { id } = start.steps[0]
    expect(afterSave(rated, id, UPDATED).done[0].saved).toBe(UPDATED)
    expect(afterSave(rated, id, null).done[0].saved).toBeUndefined()
  })

  test('does not repeat an answer that was already saved elsewhere', () => {
    const start = createSession([item(1), item(2)])
    const rated = afterRating(start, MISSED)
    expect(show(afterSave(rated, start.steps[0].id, null))).toEqual([
      'recall 2',
    ])
  })

  test('brings a card back after the current one if saving failed', () => {
    const start = createSession([item(1), item(2), item(3)])
    const failed = afterFailedSave(afterRating(start, MISSED), start.steps[0])
    expect(show(failed)).toEqual(['recall 2', 'recall 1', 'recall 3'])
    expect(failed.steps[1]).toBe(start.steps[0])
    expect(failed.done).toEqual([])
  })

  test('brings back the last card, even if its repetition is shown', () => {
    const start = createSession([item(1)])
    const failed = afterFailedSave(afterRating(start, MISSED), start.steps[0])
    expect(failed).toEqual(start)
  })

  test('sums up each word once, without first looks', () => {
    let session = createSession([item(1), item(2), item(3, true)])
    session = afterRating(session, MISSED)
    session = afterRating(session, GOOD)
    session = afterLook(session, false)
    session = afterRating(session, { hanzi_to_pinyin: 'good' })
    const { reviewed, forgotten } = summarize(session)
    expect(reviewed).toBe(2)
    expect(forgotten.map((card) => card.id)).toEqual([1])
  })
})
