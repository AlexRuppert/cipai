import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeEach, expect, test } from 'bun:test'
import { rawDb } from '@/server/db/connection'
import { advanceSchedules } from '@/server/admin/management'
import { SKILLS, type Skill } from '@/lib/flashcard/directions'
import { buildSession } from '@/lib/flashcard/review'
import { skillsTurnedOn } from '@/lib/flashcard/skills'
import type { FlashcardDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'

type Card = FlashcardDto.Output.Get

let owner: TestUser
let phraseIds: number[]
let card: Card

const add = async (phraseId: number, user = owner) =>
  (await user.request<Card>('POST', '/flashcards', { phraseId })).body
const get = async (id = card.id) =>
  (await owner.request<Card>('GET', `/flashcards/${id}`)).body
const setSkills = (skills: string[], user = owner) =>
  user.request<Card>('PUT', `/flashcards/${card.id}/skills`, { skills })

/** Rates every answer of a skill, as a device that has loaded the card would. */
async function rate(skill: Skill, rating: string, from?: Card) {
  const { directions } = from ?? (await get())
  const { directions: names } = SKILLS.find(({ name }) => name === skill)!
  return owner.request<Card>('POST', `/flashcards/${card.id}/reviews`, {
    ratings: directions
      .filter((d) => names.includes(d.direction))
      .map(({ direction, reps, lastReview }) => ({
        direction,
        rating,
        reps,
        lastReview: lastReview ?? undefined,
      })),
  })
}

/** The skills a session would ask now. */
async function asked(days = 0) {
  const { items } = await FlashcardsService.getScheduled(owner.id, days)
  return buildSession(items, new Date(), days).items.map(({ skill }) => skill)
}

beforeEach(async () => {
  owner = await createUser()
  const { body } = await owner.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        phraseInput('读', 'du2', 'to read'),
        phraseInput('说', 'shuo1', 'to speak'),
        phraseInput('听', 'ting1', 'to listen'),
      ],
    },
  )
  phraseIds = body.map(({ id }) => id)
  card = await add(phraseIds[0]!)
})

test('can be changed by the owner only', async () => {
  const other = await createUser()
  expect((await setSkills(['Read'], other)).status).toBe(404)
  expect((await setSkills([], other)).status).toBe(404)
  for (const invalid of [['Write'], ['Read', 'Read']]) {
    expect((await setSkills(invalid)).status).toBe(422)
  }
  expect(skillsTurnedOn((await get()).directions)).toHaveLength(3)

  const { status, body } = await setSkills(['Read', 'Listen'])
  expect(status).toBe(200)
  expect(skillsTurnedOn(body.directions)).toEqual(['Read', 'Listen'])
})

test('a skill turned off is not asked, and continues when turned on again', async () => {
  await rate('Read', 'good')
  advanceSchedules(owner.id, 5)
  const before = await get()
  expect((await asked()).toSorted()).toEqual(['Listen', 'Read', 'Speak'])

  await setSkills(['Speak', 'Listen'])
  expect(await asked()).toEqual(['Speak', 'Listen'])
  // a session that began before, on another device
  expect((await rate('Read', 'good', before)).status).toBe(409)

  const { body } = await setSkills(['Read', 'Speak', 'Listen'])
  expect(body).toEqual(before)
})

test('an excluded word never comes up, and continues when included again', async () => {
  await rate('Read', 'good')
  advanceSchedules(owner.id, 5)
  const before = await get()
  const { status, body } = await setSkills([])
  expect(status).toBe(200)
  expect(skillsTurnedOn(body.directions)).toEqual([])

  expect(await asked(30)).toEqual([])
  const total = async (path: string) =>
    (await owner.request<{ total: number }>('GET', `/flashcards${path}`)).body
      .total
  expect(await total('/scheduled?dueInDays=30')).toBe(0)
  expect(await total('/practice')).toBe(0)
  expect(await total('')).toBe(1)
  // a session that began before, on another device
  expect((await rate('Read', 'good', before)).status).toBe(409)

  expect((await setSkills(['Read', 'Speak', 'Listen'])).body).toEqual(before)
})

test('a word can be saved without review, and stays so when added again', async () => {
  const phraseId = phraseIds[1]!
  const { body } = await owner.request<Card>('POST', '/flashcards', {
    phraseId,
    skills: [],
  })
  expect(skillsTurnedOn(body.directions)).toEqual([])
  expect(await asked()).toEqual(['Read'])
  expect(skillsTurnedOn((await add(phraseId)).directions)).toEqual([])
})

test('the library counts all excluded words of the user, and finds them', async () => {
  const other = await createUser()
  const second = await add(phraseIds[1]!)
  await add(phraseIds[1]!, other)
  await setSkills([])
  await owner.request('PUT', `/flashcards/${second.id}/skills`, {
    skills: ['Read'],
  })
  const page = async (query: string, user = owner) =>
    (
      await user.request<{ items: Card[]; excluded: number }>(
        'GET',
        `/flashcards${query}`,
      )
    ).body
  const ids = ({ items }: { items: Card[] }) => items.map(({ id }) => id)
  expect((await page('')).excluded).toBe(1)
  expect((await page('?phraseQuery=speak')).excluded).toBe(1)
  expect((await page('', other)).excluded).toBe(0)
  expect(ids(await page('?turnedOff=all'))).toEqual([card.id])
  expect(ids(await page('?turnedOff=some'))).toEqual([second.id])
})

test('the scheduled view and the due count leave out what is turned off', async () => {
  await rate('Read', 'good')
  await setSkills(['Read'])
  const scheduled = (days: number, query = '') =>
    owner.request<{ total: number; due: number }>(
      'GET',
      `/flashcards/scheduled?dueInDays=${days}${query}`,
    )
  expect((await scheduled(1)).body).toMatchObject({ total: 0, due: 0 })
  expect((await scheduled(7)).body).toMatchObject({ total: 1, due: 0 })
  expect((await scheduled(7, '&skill=Speak')).body.total).toBe(0)
})

test('without Read, a new word starts with the others at once', async () => {
  await setSkills(['Speak', 'Listen'])
  expect(await asked()).toEqual(['Speak', 'Listen'])
  expect((await rate('Speak', 'good')).status).toBe(200)
})

test('without an unlearned Read, the others start the next day', async () => {
  await rate('Read', 'again')
  await setSkills(['Speak'])
  expect(await asked()).toEqual([])
  advanceSchedules(owner.id, 1)
  expect(await asked()).toEqual(['Speak'])
})

test('Speak turned on after Read was learned starts the next day at the earliest', async () => {
  await setSkills(['Read'])
  await rate('Read', 'easy')
  await setSkills(['Read', 'Speak'])
  expect(await asked(2)).toEqual([])
  advanceSchedules(owner.id, 1)
  expect(await asked()).toEqual(['Speak'])
})

test('an answer can still be undone after its skill was turned off', async () => {
  const before = await get()
  const { body } = await rate('Read', 'good')
  await setSkills(['Listen'])
  const undo = await owner.request(
    'POST',
    `/flashcards/${card.id}/reviews/undo`,
    {
      answers: body.directions
        .filter(({ reps }) => reps > 0)
        .map(({ direction, reps, lastReview }) => ({
          direction,
          reps,
          lastReview,
        })),
    },
  )
  expect(undo.status).toBe(200)
  const after = await get()
  expect(skillsTurnedOn(after.directions)).toEqual(['Listen'])
  const read = ({ directions }: Card) =>
    directions
      .filter((d) => d.direction.startsWith('hanzi'))
      .map((d) => ({ ...d, isActive: true }))
  expect(read(after)).toEqual(read(before))
})

test('a reset and adding the word again keep the choice', async () => {
  await rate('Read', 'good')
  await setSkills(['Speak'])
  const { body } = await owner.request<Card>(
    'POST',
    `/flashcards/${card.id}/reset`,
  )
  expect(skillsTurnedOn(body.directions)).toEqual(['Speak'])
  expect(await asked()).toEqual(['Speak'])
  expect(skillsTurnedOn((await add(phraseIds[0]!)).directions)).toEqual([
    'Speak',
  ])
})

test('new words get the skills chosen in the settings', async () => {
  const patch = (newWordSkills: string[]) =>
    owner.request('PATCH', '/settings', { newWordSkills })
  expect((await patch([])).status).toBe(422)
  expect((await patch(['Read'])).status).toBe(200)
  expect(skillsTurnedOn((await add(phraseIds[1]!)).directions)).toEqual([
    'Read',
  ])
  expect(skillsTurnedOn((await get()).directions)).toHaveLength(3)
  const other = await createUser()
  expect(
    skillsTurnedOn((await add(phraseIds[1]!, other)).directions),
  ).toHaveLength(3)
})

test('many words can be changed at once, but only the own ones that fit', async () => {
  const other = await createUser()
  const foreign = await add(phraseIds[1]!, other)
  const second = await add(phraseIds[1]!)
  const third = await add(phraseIds[2]!)
  const setAll = (cards: object, skills: string[]) =>
    owner.request<{ count: number }>('PUT', '/flashcards/skills', {
      cards,
      skills,
    })
  const skillsOf = async (id: number) =>
    skillsTurnedOn((await get(id)).directions)

  expect((await setAll({ phraseQuery: 'speak' }, ['Listen'])).body).toEqual({
    count: 1,
  })
  expect(await skillsOf(second.id)).toEqual(['Listen'])
  expect(await skillsOf(third.id)).toHaveLength(3)

  await rate('Read', 'good')
  expect((await setAll({ levels: [0] }, ['Read'])).body).toEqual({ count: 2 })
  expect(await skillsOf(card.id)).toHaveLength(3)
  expect(await skillsOf(second.id)).toEqual(['Read'])
  expect((await setAll({}, ['Speak'])).body).toEqual({ count: 3 })
  expect((await setAll({ phraseQuery: 'speak' }, [])).body.count).toBe(1)
  expect(await skillsOf(second.id)).toEqual([])
  expect((await setAll({ turnedOff: 'all' }, ['Read'])).body.count).toBe(1)
  expect(await skillsOf(second.id)).toEqual(['Read'])

  const untouched = rawDb
    .query<{ n: number }, [number]>(
      'SELECT count(*) AS n FROM flashcard_directions WHERE flashcard_id = ? AND is_active',
    )
    .get(foreign.id)!
  expect(untouched.n).toBe(5)
})

test('practice asks only skills that are turned on', async () => {
  await rate('Read', 'good')
  advanceSchedules(owner.id, 1)
  const total = async () =>
    (await owner.request<{ total: number }>('GET', '/flashcards/practice')).body
      .total
  await setSkills(['Read'])
  expect(await total()).toBe(1)
  await setSkills(['Listen'])
  rawDb.run(
    "UPDATE flashcard_directions SET due = ? WHERE flashcard_id = ? AND direction = 'pinyin_to_meaning'",
    [new Date(Date.now() + 86_400_000).toISOString(), card.id],
  )
  expect(await total()).toBe(0)
})
