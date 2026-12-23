// Random reviews, undos, resets and removals of a few cards, always in the same order.
import { createUser, phraseInput } from '@/test/api'
import { expect, test } from 'bun:test'
import { rawDb } from '@/server/db/connection'
import { findOrphans } from '@/server/db/orphans'
import { isLocked, SKILLS } from '@/lib/flashcard/directions'
import { RetentionLevels } from '@/lib/settings/user-settings'
import type { CardDirection } from '@/server/db/schema'
import { SettingsService } from '../settings/settings.service'
import type { FlashcardDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'

type Directions = FlashcardDto.Output.Get['directions']
interface Log {
  rating: string
  state: string
  state_after: string
  scheduled_days: number
  reviewed_at: string
}

const DAY = 86_400_000

/** Locked directions get a new date when they are unlocked, so theirs has no meaning. */
const comparable = (directions: Directions) =>
  directions.map((d) => (isLocked(d, directions) ? { ...d, due: null } : d))

const logsOf = rawDb.query<Log, [number]>(
  'SELECT * FROM flashcard_review_logs WHERE flashcard_direction_id = ? ORDER BY id',
)

function expectMatchingHistory(directions: Directions) {
  for (const direction of directions) {
    const logs = logsOf.all(direction.id)
    const last = logs.at(-1)
    expect(direction.reps).toBe(logs.length)
    expect(direction.lapses).toBe(
      logs.filter((l) => l.rating === 'again' && l.state === 'reviewing')
        .length,
    )
    expect(direction.state).toBe((last?.state_after ?? 'new') as 'new')
    expect(direction.lastReview?.toISOString()).toBe(last?.reviewed_at)
    for (const [i, log] of logs.entries()) {
      expect(log.state).toBe(logs[i - 1]?.state_after ?? 'new')
    }
    if (last) {
      expect(direction.due.getTime()).toBe(
        Math.trunc(
          new Date(last.reviewed_at).getTime() + direction.scheduledDays * DAY,
        ),
      )
    }
  }
}

test('undo restores the exact schedule, which always matches the history', async () => {
  let seed = 7
  const random = () =>
    (seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff) / 0x80000000
  const pick = <T>(values: readonly T[]) =>
    values[Math.floor(random() * values.length)]!

  const user = await createUser()
  const { body: phrases } = await user.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: ['甲', '乙', '丙'].map((text, i) =>
        phraseInput(text, `jia${i + 1}`, 'random'),
      ),
    },
  )
  const add = async (phraseId: number) => ({
    phraseId,
    id: (await FlashcardsService.create({ phraseId }, user.id))!.id,
    /** Every answer that can be undone, with the schedules before it. */
    answers: [] as { names: CardDirection[]; before: Directions }[],
  })
  const cards = await Promise.all(phrases.map(({ id }) => add(id)))
  const load = async (id: number) =>
    (await FlashcardsService.get(id, user.id))!.directions
  const counts = { rate: 0, undo: 0, reset: 0, remove: 0 }
  let now = Date.now()

  for (let step = 0; step < 400; step++) {
    const index = Math.floor(random() * cards.length)
    const card = cards[index]!
    const directions = await load(card.id)
    const action = pick([
      ...Array<'rate'>(12).fill('rate'),
      ...Array<'undo'>(6).fill('undo'),
      'reset',
      'remove',
    ] as const)
    counts[action]++

    if (action === 'rate') {
      if (random() < 0.3) {
        SettingsService.update(user.id, { retention: pick(RetentionLevels) })
      }
      const rated = directions.filter(
        (d) =>
          pick(SKILLS).directions.includes(d.direction) &&
          !isLocked(d, directions),
      )
      if (!rated.length) continue
      now += Math.round(random() * pick([0.01, 1, 40]) * DAY)
      const result = FlashcardsService.review(
        card.id,
        rated.map((d) => ({
          ...d,
          rating: pick(['again', 'good', 'good', 'easy'] as const),
        })),
        user.id,
        new Date(now),
      )
      expect(result).toBe('saved')
      const names = rated.map((d) => d.direction)
      card.answers.push({ names, before: directions })
    } else if (action === 'undo') {
      const answer = card.answers.pop()
      if (!answer) continue
      const answers = directions.filter((d) =>
        answer.names.includes(d.direction),
      )
      const undo = () => FlashcardsService.undoReview(card.id, answers, user.id)
      expect(undo()).toBe('undone')
      expect(comparable(await load(card.id))).toEqual(comparable(answer.before))
      expect(undo()).toBe('conflict')
    } else if (action === 'reset') {
      expect(FlashcardsService.reset(card.id, user.id)).toBe(true)
      card.answers = []
      expect((await load(card.id)).every((d) => d.reps === 0)).toBe(true)
    } else {
      expect(FlashcardsService.delete(card.id, user.id)).toBe(true)
      for (const { id } of directions) expect(logsOf.all(id)).toEqual([])
      cards[index] = await add(card.phraseId)
    }
    expectMatchingHistory(await load(cards[index]!.id))
  }
  expect(Math.min(...Object.values(counts))).toBeGreaterThan(5)
  expect(findOrphans()).toEqual([])
})
