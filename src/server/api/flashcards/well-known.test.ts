import { rawDb } from '@/server/db/connection'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import type { FlashcardDto } from './flashcards.schema'

let alice: TestUser
let bob: TestUser

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const { body } = await alice.request<{ id: number; key: string }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        phraseInput('鹰', 'ying1', 'eagle'),
        phraseInput('鹅', 'e2', 'goose'),
      ],
    },
  )
  await alice.request('POST', '/tags', { name: 'bird of prey' })
  for (const { id } of body)
    await alice.request('POST', '/flashcards', {
      phraseId: id,
      tagNames:
        id === body.find(({ key }) => key.startsWith('鹰'))!.id
          ? ['bird of prey']
          : [],
    })
  await bob.request('POST', '/flashcards', { phraseId: body[1]!.id })
  const inDays = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString()
  rawDb.run(
    `UPDATE flashcard_directions SET reps = 5, state = 'reviewing', stability = 200, stability_fast = 160,
       due = ?, last_review = ?
     WHERE flashcard_id IN (SELECT id FROM flashcards WHERE user_id = ?)`,
    [inDays(30), inDays(-40), alice.id],
  )
})

async function wellKnown(user: TestUser, query = '') {
  const { status, body } = await user.request<FlashcardDto.Output.WellKnown>(
    'GET',
    `/flashcards/well-known${query}`,
  )
  expect(status).toBe(200)
  return body
}
const hanzi = (words: FlashcardDto.Output.WellKnown) =>
  words.map(({ flashcard }) => flashcard.phrase.charText).sort()

test('offers well-known words with the intervals of the ratings', async () => {
  const words = await wellKnown(alice)
  expect(hanzi(words)).toEqual(['鹅', '鹰'].sort())
  expect(words[0]!.skill).toBe('Read')
  expect(words[0]!.flashcard.directions[0]!.intervals).toBeObject()
})

test('keeps to the filter of a limited session', async () => {
  const { body: tags } = await alice.request<{ id: number }[]>('GET', '/tags')
  expect(hanzi(await wellKnown(alice, `?tagIds=${tags[0]!.id}`))).toEqual([
    '鹰',
  ])
})

test('shows only the words of the user', async () => {
  // his card of the same word was never reviewed
  expect(await wellKnown(bob)).toEqual([])
})
