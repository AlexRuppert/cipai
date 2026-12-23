import '@/test/api'
import type { FsrsRating } from '@/server/db/schema'
import { describe, expect, test } from 'bun:test'
import { DefaultScheduler, Rating } from 'ts-fsrs'
import {
  RETENTION,
  RetentionLevels,
  type RetentionLevel,
} from '@/lib/settings/user-settings'
import { FsrsService } from './fsrs.service'

const START = new Date('2026-01-01T12:00:00Z')
const DAY = 86_400_000

type Row = Parameters<typeof FsrsService.schedule>[0]

const newRow: Row = {
  id: 1,
  direction: 'hanzi_to_meaning',
  isActive: true,
  due: START,
  stability: 0,
  stabilityFast: 0,
  difficulty: 0,
  scheduledDays: 0,
  learningSteps: 0,
  reps: 0,
  lapses: 0,
  state: 'new',
  lastReview: null,
}

/** Reviews a new word, each time `delay` times its interval after the last review. */
function simulate(
  ratings: FsrsRating[],
  { delay = 1, retention = 'relaxed' as RetentionLevel } = {},
) {
  let row = newRow
  let now = START
  return ratings.map((rating) => {
    const { schedule, log } = FsrsService.schedule(row, rating, now, retention)
    row = { ...row, ...schedule }
    now = new Date(now.getTime() + schedule.scheduledDays * delay * DAY)
    return { ...schedule, log }
  })
}

describe('schedule', () => {
  test('matches the library when the state is stored between reviews', async () => {
    const scheduler = await DefaultScheduler({ desiredRetention: 0.9 })
    let card = scheduler.newCard({ now: START })
    let now = START
    for (const result of simulate([
      'again',
      'good',
      'good',
      'again',
      'good',
      'easy',
    ])) {
      const grade = {
        again: Rating.Again,
        hard: Rating.Hard,
        good: Rating.Good,
        easy: Rating.Easy,
      }[result.log.rating]
      card = scheduler.review({ card, grade, now }).card
      now = card.dueAt
      expect(result.due).toEqual(card.dueAt)
      expect(result).toMatchObject({
        stability: card.stability,
        stabilityFast: card.stabilityFast,
        difficulty: card.difficulty,
        reps: card.reps,
        lapses: card.lapses,
      })
    }
  })

  test.each(RetentionLevels)(
    'at %s, words are due when the intended chance of knowing them is reached',
    async (retention) => {
      const { model } = await DefaultScheduler()
      const reviews = simulate(['good', 'good', 'good'], { retention })
      for (const review of reviews) {
        expect(model.forgettingCurve(review, review.scheduledDays)).toBeCloseTo(
          RETENTION[retention],
          2,
        )
      }
    },
  )

  test('waits less the more should be remembered', () => {
    const days = RetentionLevels.map(
      (retention) =>
        simulate(['good', 'good', 'good'], { retention })[2].scheduledDays,
    )
    expect(days.map(Math.round)).toEqual([92, 28, 9])
  })

  test('ends learning after a first Easy at every retention', () => {
    for (const retention of RetentionLevels) {
      const [easy] = simulate(['easy'], { retention })
      expect(easy.state).toBe('reviewing')
      expect(easy.scheduledDays).toBeGreaterThan(13)
      expect(easy.scheduledDays).toBeLessThanOrEqual(14)
    }
  })

  test('counts a first Easy as a Good that waits 14 days', () => {
    const [good] = simulate(['good'])
    const [easy, next] = simulate(['easy', 'good'])
    expect(easy).toMatchObject({
      stability: good.stability,
      stabilityFast: good.stabilityFast,
      difficulty: good.difficulty,
      scheduledDays: 14,
      due: new Date(START.getTime() + 14 * DAY),
      log: { rating: 'easy' },
    })
    expect(next.log.scheduledDays).toBe(14)
    expect(next.scheduledDays).toBeGreaterThan(14)
    expect(next.scheduledDays).toBeLessThan(60)
  })

  test('never waits longer than 360 days', () => {
    const last = simulate(['good', 'easy', 'easy', 'easy', 'easy']).at(-1)!
    expect(last.scheduledDays).toBe(360)
  })

  test('predicts the interval of every rating', () => {
    const [first] = simulate(['good'])
    const intervals = FsrsService.intervals(
      { ...newRow, ...first },
      first.due,
      'relaxed',
    )
    expect(intervals.good).toBe(simulate(['good', 'good'])[1].scheduledDays)
    expect(intervals.again).toBeLessThan(intervals.good)
    expect(intervals.good).toBeLessThan(intervals.easy)
  })

  test('counts a lapse and shortens the interval', () => {
    const [, , before, lapse] = simulate(['good', 'good', 'good', 'again'])
    expect(lapse).toMatchObject({ lapses: 1, reps: 4, state: 'relearning' })
    expect(lapse.scheduledDays).toBeLessThan(before.scheduledDays / 10)
  })

  test('works if the clock of the server was set back since the last review', () => {
    const [first] = simulate(['good'])
    const row = { ...newRow, ...first }
    const earlier = new Date(START.getTime() - 5000)
    const { schedule, log } = FsrsService.schedule(
      row,
      'good',
      earlier,
      'relaxed',
    )
    expect(log).toMatchObject({ elapsedDays: 0, reviewedAt: START })
    expect(schedule.due.getTime()).toBeGreaterThan(START.getTime())
    expect(FsrsService.intervals(row, earlier, 'relaxed').good).toBe(
      schedule.scheduledDays,
    )
  })

  test('keeps the rules for any ratings, delays and changes of retention', () => {
    let seed = 1
    const random = () =>
      (seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff) / 0x80000000
    const pick = <T>(values: readonly T[]) =>
      values[Math.floor(random() * values.length)]!

    for (let word = 0; word < 150; word++) {
      let row = newRow
      let now = START.getTime()
      for (let review = 0; review < 12; review++) {
        const retention = pick(RetentionLevels)
        const rating = pick(['again', 'good', 'good', 'easy'] as const)
        const at = new Date(now)
        const shown = FsrsService.intervals(row, at, retention)
        const { schedule } = FsrsService.schedule(row, rating, at, retention)

        expect(shown[rating]).toBe(schedule.scheduledDays)
        expect(shown.again).toBeGreaterThan(0)
        expect(shown.again).toBeLessThanOrEqual(1)
        expect(shown.good).toBeGreaterThanOrEqual(shown.again)
        expect(shown.easy).toBeGreaterThanOrEqual(shown.good)
        expect(shown.easy).toBeLessThanOrEqual(review === 0 ? 14 : 360)
        expect(schedule.due).toEqual(
          new Date(now + schedule.scheduledDays * DAY),
        )
        if (rating !== 'again') {
          expect(schedule.stability).toBeGreaterThanOrEqual(row.stability)
        }
        // forgetting must not lock Speak and Listen again
        if (row.state === 'reviewing' || row.state === 'relearning') {
          expect(['reviewing', 'relearning']).toContain(schedule.state)
        }
        row = { ...row, ...schedule }
        // at once, early, on time, late or after years
        const delay = pick([0, random(), 1, 1 + 3 * random()])
        const days = pick([schedule.scheduledDays * delay, 3000 * delay])
        now = Math.round(now + days * DAY)
      }
    }
  })

  test('accepts early and late reviews and records the real time between', () => {
    for (const delay of [0.1, 3]) {
      const [first, second] = simulate(['good', 'good'], { delay })
      expect(second.log.elapsedDays).toBeCloseTo(first.scheduledDays * delay, 3)
      expect(second.log.scheduledDays).toBe(first.scheduledDays)
      expect(second.scheduledDays).toBeGreaterThan(0)
    }
  })
})
