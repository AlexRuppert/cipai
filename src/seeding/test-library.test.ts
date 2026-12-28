import { createUser, type TestUser } from '@/test/api'
import { buildSession } from '@/lib/flashcard/review'
import { isLocked } from '@/lib/flashcard/directions'
import { FlashcardsService } from '@/server/api/flashcards/flashcards.service'
import { LibraryService } from '@/server/api/flashcards/library.service'
import { ReviewService } from '@/server/api/flashcards/review.service'
import { findOrphans } from '@/server/db/orphans'
import { omit } from 'radashi'
import { afterAll, beforeAll, expect, test } from 'bun:test'
import {
  addTestWords,
  isTestAccount,
  restoreTestLibrary,
  testWords,
} from './test-library'
import { AI_PHRASES, HISTORIES } from './test-library-data'
import { seedTags } from './tags'

const DAY = 86_400_000
const envBefore = { ...process.env }

let tester: TestUser
beforeAll(async () => {
  tester = await createUser()
  process.env.DEBUG_TOOLS = '1'
  process.env.TEST_USERNAME = tester.name
  await addTestWords()
  await restoreTestLibrary(tester.id)
})
afterAll(() => {
  for (const name of ['DEBUG_TOOLS', 'TEST_USERNAME']) {
    if (envBefore[name] === undefined) delete process.env[name]
    else process.env[name] = envBefore[name]
  }
})

const library = async (user = tester) =>
  (await LibraryService.all({}, user.id)).items

/** Everything a tester can see, without ids and with dates relative to now. */
async function snapshot() {
  const now = Date.now()
  const relative = (date: Date | null) =>
    date && Math.round((date.getTime() - now) / 60_000)
  return (await library())
    .map(({ phrase, tags, directions }) => ({
      word: phrase.charText,
      tags: tags.map((tag) => tag.name).toSorted(),
      directions: directions.map((d) => ({
        direction: d.direction,
        state: d.state,
        reps: d.reps,
        lapses: d.lapses,
        stability: d.stability.toFixed(2),
        due: relative(d.due),
      })),
    }))
    .toSorted((a, b) => a.word.localeCompare(b.word))
}

/** Rounded minutes can differ by one between two runs. */
const withoutDue = (cards: Awaited<ReturnType<typeof snapshot>>) =>
  cards.map((card) => ({
    ...card,
    directions: card.directions.map((direction) => omit(direction, ['due'])),
  }))

test('the word lists are consistent', () => {
  const words = [...testWords, ...AI_PHRASES].map((word) => word.charText)
  expect(new Set(words).size).toBe(words.length)
  const listed = Object.values(HISTORIES).flatMap((h) => h.words.split(' '))
  expect(new Set(listed).size).toBe(listed.length)
  expect(listed.filter((word) => !words.includes(word))).toEqual([])
})

test('every history leads to the state it describes', async () => {
  const cards = await library()
  const now = Date.now()
  const daysUntil = (due: Date) => (due.getTime() - now) / DAY
  const cardsOf = (name: string) =>
    HISTORIES[name].words
      .split(' ')
      .map((word) => cards.find((c) => c.phrase.charText === word)!)
  const nextDue = (name: string) =>
    cardsOf(name).map((card) =>
      Math.min(
        ...card.directions
          .filter((d) => !isLocked(d, card.directions))
          .map((d) => daysUntil(d.due)),
      ),
    )
  const read = (name: string) =>
    cardsOf(name).flatMap((card) =>
      card.directions.filter((d) => d.direction.startsWith('hanzi')),
    )

  for (const name of ['missed', 'due', 'overdue', 'uneven', 'forgottenNow']) {
    expect([name, Math.max(...nextDue(name)) <= 0.02]).toEqual([name, true])
  }
  for (const d of cardsOf('missed').flatMap((card) => card.directions)) {
    expect(d.lapses).toBeGreaterThanOrEqual(2)
    expect(daysUntil(d.due)).toBeLessThan(0)
  }
  expect(Math.max(...nextDue('overdue'))).toBeLessThan(-30)
  expect(Math.min(...nextDue('soon'))).toBeGreaterThan(0)
  expect(Math.max(...nextDue('soon'))).toBeLessThan(2)
  expect(Math.min(...nextDue('wellKnown'))).toBeGreaterThan(14)
  for (const d of read('easyAtOnce')) {
    expect(daysUntil(d.due)).toBeGreaterThan(7)
  }
  for (const card of cardsOf('startedYesterday')) {
    const listen = card.directions.find(
      (d) => d.direction === 'pinyin_to_meaning',
    )!
    expect(isLocked(listen, card.directions)).toBe(false)
    expect(daysUntil(listen.due)).toBeLessThan(0)
  }
  for (const d of read('forgottenNow')) expect(d.state).toBe('relearning')
  for (const d of read('learningNow')) expect(d.state).toBe('learning')
})

test('it offers reviews for several sessions and new words', async () => {
  const cards = await library()
  expect(cards).toHaveLength(testWords.length + AI_PHRASES.length)
  const { items } = buildSession(cards, new Date())
  expect(items.filter((item) => !item.isNewWord).length).toBeGreaterThan(60)
  const isNew = (card: (typeof cards)[number]) =>
    card.directions.every((d) => d.reps === 0)
  expect(cards.filter(isNew).length).toBeGreaterThan(30)
})

test('restoring brings the same state back and changes nobody else', async () => {
  const other = await createUser()
  await restoreTestLibrary(other.id)
  const othersBefore = await library(other)
  const before = await snapshot()

  const due = (await LibraryService.getScheduled(tester.id, 0)).items
  FlashcardsService.delete([due[0].id], tester.id)
  ReviewService.reset([due[1].id], tester.id)
  await tester.request('POST', '/tags', { name: 'my own' })
  await tester.request('PATCH', '/settings', { retention: 'thorough' })
  await tester.request('POST', '/debug/advance', { days: 30 })
  expect(withoutDue(await snapshot())).not.toEqual(withoutDue(before))

  expect((await tester.request('POST', '/debug/restore')).status).toBe(200)
  const after = await snapshot()
  expect(withoutDue(after)).toEqual(withoutDue(before))
  for (const [i, card] of after.entries()) {
    for (const [j, { due }] of card.directions.entries()) {
      const difference = due! - before[i].directions[j].due!
      expect(Math.abs(difference)).toBeLessThanOrEqual(1)
    }
  }
  const { body: tags } = await tester.request<unknown[]>('GET', '/tags')
  expect(tags).toHaveLength(seedTags.length)
  const { body: settings } = await tester.request('GET', '/settings')
  expect(settings).toMatchObject({ retention: 'normal' })
  expect(await library(other)).toEqual(othersBefore)
  expect(findOrphans()).toEqual([])
})

test('only the test account can be overwritten', async () => {
  const other = await createUser()
  const status = async (user: TestUser) =>
    (await user.request('GET', '/debug/schedule')).body
  expect(await status(tester)).toMatchObject({ canRestore: true })
  expect(await status(other)).toMatchObject({ canRestore: false })
  expect((await other.request('POST', '/debug/restore')).status).toBe(404)
  expect(await library(other)).toEqual([])

  delete process.env.DEBUG_TOOLS
  expect((await tester.request('POST', '/debug/restore')).status).toBe(404)
  process.env.DEBUG_TOOLS = '1'

  delete process.env.TEST_USERNAME
  expect(isTestAccount(tester.id)).toBe(false)
  expect((await tester.request('POST', '/debug/restore')).status).toBe(404)
  process.env.TEST_USERNAME = tester.name
})
