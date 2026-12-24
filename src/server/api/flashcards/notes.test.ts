import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeEach, expect, test } from 'bun:test'
import { MAX_NOTE_LENGTH, type SavedNote } from '@/lib/flashcard/notes'
import type { FlashcardDto } from './flashcards.schema'

type Card = FlashcardDto.Output.Get

let owner: TestUser
let other: TestUser
let phraseId: number
let card: Card

const add = async (user = owner) =>
  (await user.request<Card>('POST', '/flashcards', { phraseId })).body
const get = async () =>
  (await owner.request<Card>('GET', `/flashcards/${card.id}`)).body
const save = (note: unknown, before: string | null = null, user = owner) =>
  user.request<SavedNote & { isSaved: boolean }>(
    'PUT',
    `/flashcards/${card.id}/note`,
    { note, before },
  )
const search = async (text: string, user = owner) =>
  (
    await user.request<FlashcardDto.Output.Page>(
      'GET',
      `/flashcards?phraseQuery=${encodeURIComponent(text)}`,
    )
  ).body.total

beforeEach(async () => {
  owner = await createUser()
  other = await createUser()
  const { body } = await owner.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('瞧', 'qiao2', 'to glance')] },
  )
  phraseId = body[0]!.id
  card = await add()
})

test('a note is saved, changed and removed as plain text', async () => {
  expect(card.note).toBeNull()
  const saved = await save(' <b>hand</b>\r\nover eye ')
  expect(saved.status).toBe(200)
  expect(saved.body).toMatchObject({
    isSaved: true,
    note: '<b>hand</b>\nover eye',
  })
  expect(await get()).toMatchObject({
    note: '<b>hand</b>\nover eye',
    updatedAt: saved.body.updatedAt,
  })
  expect((await save('  ', saved.body.note)).body.note).toBeNull()
  expect((await get()).note).toBeNull()
})

test('a note that is too long or no text is refused', async () => {
  expect((await save('手'.repeat(MAX_NOTE_LENGTH))).status).toBe(200)
  for (const invalid of ['手'.repeat(MAX_NOTE_LENGTH + 1), 5, undefined]) {
    expect((await save(invalid)).status).toBe(422)
  }
  expect((await get()).note).toHaveLength(MAX_NOTE_LENGTH)
})

test('is private, also for the same word', async () => {
  await save('secretword')
  const foreign = await add(other)
  expect(foreign.note).toBeNull()
  expect((await save('mine', 'secretword', other)).status).toBe(404)
  expect(await search('secretword', other)).toBe(0)
  const found = await other.request('GET', '/dictionary/search?q=瞧')
  expect(JSON.stringify(found.body)).not.toContain('secretword')
  expect((await get()).note).toBe('secretword')
})

test('a change on another device is not overwritten unseen', async () => {
  const first = await save('phone')
  // the answer got lost, and the phone sends it again
  expect((await save('phone')).body).toEqual(first.body)
  const refused = await save('tablet')
  expect(refused.body).toEqual({ ...first.body, isSaved: false })
  expect((await get()).note).toBe('phone')
  expect((await save('tablet', 'phone')).body.isSaved).toBe(true)
  const { updatedAt } = await get()
  expect(new Date(updatedAt) > new Date(first.body.updatedAt)).toBe(true)
})

test('the library search finds notes, together with the filter', async () => {
  await save('Hand over EYE, 100% sure')
  expect(await search('eye hand')).toBe(1)
  expect(await search('100%')).toBe(1)
  expect(await search('glance')).toBe(1)
  expect(await search('eye glance')).toBe(0)
  expect(await search('\0')).toBe(0)
  const { body } = await owner.request<{ total: number }>(
    'GET',
    '/flashcards?phraseQuery=eye&ai=true&untagged=true&oftenForgotten=true',
  )
  expect(body.total).toBe(0)
})

test('a note stays after a reset and goes with the card', async () => {
  await save('sticky')
  const reset = await owner.request<Card>(
    'POST',
    `/flashcards/${card.id}/reset`,
  )
  expect(reset.body.note).toBe('sticky')
  expect((await add()).note).toBe('sticky')
  await owner.request('DELETE', `/flashcards/${card.id}`)
  expect((await add()).note).toBeNull()
  expect(await search('sticky')).toBe(0)
})
