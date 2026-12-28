// Two devices of one user with a bad connection, in a random but always equal order. Every
// answer must count exactly once, unless the word was changed since the device loaded it.
import { createUser, phraseInput } from '@/test/api'
import { expect, test } from 'bun:test'
import { inPractice, SKILL_NAMES, SKILLS } from '@/lib/flashcard/directions'
import {
  ageInSeconds,
  createUnsentAnswers,
  type UnsentAnswer,
} from '@/lib/flashcard/unsent-answers'
import { buildUndo } from '@/lib/flashcard/review'
import { RetentionLevels } from '@/lib/settings/user-settings'
import { advanceSchedules } from '@/server/admin/management'
import { findOrphans } from '@/server/db/orphans'
import type { CardDirection, FsrsRating } from '@/server/db/schema'
import { FsrsService, newSchedule } from '../fsrs/fsrs.service'
import { SettingsService } from '../settings/settings.service'
import { ProgressService } from '../statistics/progress.service'
import { StatisticsService } from '../statistics/statistics.service'
import type { FlashcardDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'
import { ReviewService } from './review.service'

type Card = FlashcardDto.Output.Get
type Undo = Parameters<typeof ReviewService.undoReview>[1]

/** What the server should have in the history of a direction. */
interface Counted {
  rating: FsrsRating
  at: number
  retention: (typeof RetentionLevels)[number]
  /** Skipping time deletes what undo needs. */
  canUndo: boolean
}
interface Word {
  phraseId: number
  id: number
  history: Map<CardDirection, Counted[]>
  /** Raised by everything that can make an answer to a direction outdated. */
  versions: Map<CardDirection, number>
}

const DAY = 86_400_000

const createDevice = () => {
  let saved: string | null = null
  return {
    /** The words as this device last loaded them. */
    cards: new Map<number, { card: Card; versions: Word['versions'] }>(),
    unsent: createUnsentAnswers(() => ({
      getItem: () => saved,
      setItem: (_, value) => (saved = value),
    })),
    lastAnswer: null as { id: number; answers: Undo } | null,
  }
}
type Device = ReturnType<typeof createDevice>

async function simulate(seed: number, steps: number) {
  const random = () =>
    (seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff) / 0x80000000
  const pick = <T>(values: readonly T[]) =>
    values[Math.floor(random() * values.length)]!

  const user = await createUser()
  const { body: phrases } = await user.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: ['子', '丑', '寅'].map((text, i) =>
        phraseInput(text, `zi${i + 1}`, 'device'),
      ),
    },
  )
  const add = async (phraseId: number): Promise<Word> => {
    const card = (await FlashcardsService.create({ phraseId }, user.id))!
    const names = card.directions.map((d) => d.direction)
    return {
      phraseId,
      id: card.id,
      history: new Map(names.map((name) => [name, []])),
      versions: new Map(names.map((name) => [name, 0])),
    }
  }
  const words: Word[] = []
  for (const { id } of phrases) words.push(await add(id))
  const devices = [createDevice(), createDevice()]
  let now = Date.now()

  const outdate = (word: Word, names = [...word.versions.keys()]) => {
    for (const name of names) {
      word.versions.set(name, word.versions.get(name)! + 1)
    }
  }
  const load = async (device: Device, { id, versions }: Word) => {
    const card = (await FlashcardsService.get(id, user.id))!
    device.cards.set(id, { card, versions: new Map(versions) })
  }

  /** Which answers the server has saved, and what each device had seen before them. */
  const accepted = new Set<string>()
  const seen = new Map<string, Word['versions']>()
  const keyOf = (device: Device, answer: UnsentAnswer) =>
    `${devices.indexOf(device)} ${answer.at}`

  /** The answer reaches the server; the confirmation may not reach the device. */
  function deliver(device: Device, answer: UnsentAnswer, isConfirmed: boolean) {
    const word = words.find(({ id }) => id === answer.flashcardId)
    const { retention } = SettingsService.get(user.id)
    // as after the way through JSON
    const ratings = answer.ratings.map((rating) => ({
      ...rating,
      lastReview: rating.lastReview && new Date(rating.lastReview),
    }))
    const givenAt = new Date(now - ageInSeconds(answer, now) * 1000)
    const result = ReviewService.review(
      answer.flashcardId,
      ratings,
      user.id,
      givenAt,
    )
    const key = keyOf(device, answer)
    const names = ratings.map(({ direction }) => direction)
    if (result === 'saved') {
      expect(accepted.has(key)).toBe(false)
      accepted.add(key)
      for (const { direction, rating } of ratings) {
        const history = word!.history.get(direction)!
        // a later answer from another device can arrive first after skipping time
        const at = Math.max(givenAt.getTime(), history.at(-1)?.at ?? 0)
        history.push({ rating, at, retention, canUndo: true })
      }
      outdate(word!, names)
    } else if (word && !accepted.has(key)) {
      const versions = seen.get(key)!
      const isOutdated = names.some(
        (name) => versions.get(name) !== word.versions.get(name),
      )
      expect(isOutdated).toBe(true)
    }
    if (isConfirmed) device.unsent.forget(answer)
    return result
  }

  const actions = {
    load: async (device: Device, word: Word) => load(device, word),
    async rate(device: Device, word: Word) {
      if (random() < 0.6) await load(device, word)
      const known = device.cards.get(word.id)
      if (!known) return
      const asked = pick(SKILLS).directions
      const rated = inPractice(known.card.directions).filter((d) =>
        asked.includes(d.direction),
      )
      if (!rated.length) return
      const answer: UnsentAnswer = {
        flashcardId: word.id,
        at: now,
        ratings: rated.map(({ direction, reps, lastReview }) => ({
          direction,
          reps,
          lastReview,
          rating: pick(['again', 'good', 'good', 'easy'] as const),
        })),
      }
      device.unsent.keep(answer)
      seen.set(keyOf(device, answer), known.versions)
      const connection = pick(['good', 'good', 'offline', 'lost'] as const)
      if (connection === 'offline') return
      const result = deliver(device, answer, connection === 'good')
      if (result !== 'saved' || connection === 'lost') return
      await load(device, word)
      const { card } = device.cards.get(word.id)!
      device.lastAnswer = {
        id: word.id,
        answers: buildUndo(answer.ratings, card),
      }
    },
    async send(device: Device) {
      for (const answer of device.unsent.all()) {
        deliver(device, answer, random() < 0.7)
      }
    },
    /** Through the last answer of this device, or as the other one sees the word. */
    async undo(device: Device, word: Word) {
      const { card } = device.cards.get(word.id) ?? {}
      const reviewed = card?.directions.filter(({ reps }) => reps > 0) ?? []
      const undone =
        random() < 0.5 && reviewed.length
          ? { id: word.id, answers: [pick(reviewed)] as Undo }
          : device.lastAnswer
      if (!undone) return
      const { id, answers } = undone
      const target = words.find((w) => w.id === id)
      const result = ReviewService.undoReview(
        id,
        answers,
        user.id,
        new Date(now),
      )
      if (result !== 'undone') return
      const names = answers.map(({ direction }) => direction)
      for (const name of names) {
        expect(target!.history.get(name)!.pop()?.canUndo).toBe(true)
      }
      // without the answer to Read, the other skills can be locked again
      const isRead = SKILLS[0].directions.some((name) => names.includes(name))
      outdate(target!, isRead ? undefined : names)
    },
    async reset(_: Device, word: Word) {
      ReviewService.reset([word.id], user.id, new Date(now))
      for (const name of word.history.keys()) word.history.set(name, [])
      outdate(word)
    },
    async remove(_: Device, word: Word) {
      FlashcardsService.delete([word.id], user.id)
      words[words.indexOf(word)] = await add(word.phraseId)
    },
    async skills(_: Device, word: Word) {
      const changed = random() < 0.3 ? [...words] : [word]
      const skills = SKILL_NAMES.filter(() => random() < 0.7)
      if (!skills.length) skills.push(pick(SKILL_NAMES))
      const ids = changed.map(({ id }) => id)
      ReviewService.setSkills(ids, skills, user.id, new Date(now))
      for (const other of changed) outdate(other)
    },
    async retention() {
      SettingsService.update(user.id, { retention: pick(RetentionLevels) })
    },
    async skipTime() {
      const days = pick([1, 3, 10])
      advanceSchedules(user.id, days)
      for (const word of words) {
        for (const counted of [...word.history.values()].flat()) {
          counted.at -= days * DAY
          counted.canUndo = false
        }
        outdate(word)
      }
    },
  }
  const order = [
    ...Array<'rate'>(14).fill('rate'),
    'load',
    ...Array<'send'>(4).fill('send'),
    ...Array<'undo'>(5).fill('undo'),
    'reset',
    'remove',
    'skills',
    'skills',
    'retention',
    'skipTime',
  ] as const

  for (let step = 0; step < steps; step++) {
    // always at least a moment, as between two taps
    now += 1 + Math.round(random() * pick([1000, 60_000, DAY, 9 * DAY]))
    await actions[pick(order)](pick(devices), pick(words))
    for (const word of words) await expectCounted(word, user.id)
  }

  const counted = words.flatMap(({ id, history }) =>
    [...history].flatMap(([direction, answers]) =>
      answers.map(({ rating, at }) => {
        const reviewedAt = new Date(at).toISOString()
        return `${id} ${direction} ${rating} ${reviewedAt}`
      }),
    ),
  )
  const answers = StatisticsService.answers(user.id)
  expect(
    answers
      .map((a) => `${a.cardId} ${a.direction} ${a.rating} ${a.reviewedAt}`)
      .toSorted(),
  ).toEqual(counted.toSorted())
  const days = new Set(answers.map(({ reviewedAt }) => reviewedAt.slice(0, 10)))
  const progress = ProgressService.get(user.id, 'UTC', new Date(now))!
  expect(progress.daysLearned.ever).toBe(days.size)
  const statistics = await StatisticsService.get(user.id, 'UTC', new Date(now))
  expect(statistics.levels.reduce((a, b) => a + b)).toBe(words.length)
  const { known } = statistics.growth.at(-1)!
  expect(progress.milestones[0]!.best).toBeGreaterThanOrEqual(known)
  expect(findOrphans()).toEqual([])
  return accepted.size
}

/** The schedule is what the counted answers alone lead to, one after the other. */
async function expectCounted({ id, history }: Word, userId: string) {
  const { directions } = (await FlashcardsService.get(id, userId))!
  for (const direction of directions) {
    const start = { ...direction, ...newSchedule() }
    const expected = history.get(direction.direction)!.reduce(
      (row, { rating, at, retention }) => ({
        ...row,
        ...FsrsService.schedule(row, rating, new Date(at), retention).schedule,
      }),
      start,
    )
    const pickValues = (row: typeof expected) => ({
      reps: row.reps,
      lapses: row.lapses,
      state: row.state,
      stability: row.stability,
      difficulty: row.difficulty,
      lastReview: row.lastReview,
      due: row.reps ? row.due : null,
    })
    expect(pickValues(direction)).toEqual(pickValues(expected))
  }
}

test.each([4, 5, 16])(
  'every answer of two devices counts exactly once (%d)',
  async (seed) => {
    expect(await simulate(seed, 250)).toBeGreaterThan(20)
  },
)
