import { createUser, phraseInput } from '@/test/api'
import { findOrphans } from '@/server/db/orphans'
import { rawDb } from '@/server/db/connection'
import { expect, test } from 'bun:test'
import { removeAccount } from './management'

const count = (table: string) =>
  rawDb.query<{ n: number }, []>(`SELECT count(*) AS n FROM ${table}`).get()!.n

const PERSONAL_TABLES = [
  'user',
  'account',
  'session',
  'flashcards',
  'flashcard_directions',
  'flashcards_to_tags',
  'tags',
]

test('removing a user leaves nothing of theirs behind and nothing else changed', async () => {
  const other = await createUser()
  const { body: phrases } = await other.request<{ id: number }[]>(
    'POST',
    '/dictionary/phrases',
    { phrases: [phraseInput('树', 'shu4', 'tree')] },
  )
  const addTaggedCard = async (user: typeof other) => {
    await user.request('POST', '/tags', { name: 'nature' })
    const card = await user.request('POST', '/flashcards', {
      phraseId: phrases[0].id,
      tagNames: ['nature'],
    })
    expect(card.status).toBe(200)
  }
  await addTaggedCard(other)
  const before = [...PERSONAL_TABLES, 'phrases'].map(count)

  const leaving = await createUser()
  await addTaggedCard(leaving)
  expect(await removeAccount(leaving.id)).toBe(true)

  expect([...PERSONAL_TABLES, 'phrases'].map(count)).toEqual(before)
  expect(findOrphans()).toEqual([])
  expect(await removeAccount(leaving.id)).toBe(false)
})
