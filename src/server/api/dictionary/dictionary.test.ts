import {
  createUser,
  phraseInput,
  segmentInput,
  type TestUser,
} from '@/test/api'
import { beforeAll, describe, expect, test } from 'bun:test'
import type { PhraseDto } from './phrases/phrases.schema'
import { PhrasesService } from './phrases/phrases.service'

type Phrase = PhraseDto.Output.Get
type PhraseId = { id: number; key: string }

let alice: TestUser
let bob: TestUser

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  await alice.request('POST', '/dictionary/phrases', {
    phrases: [
      phraseInput('猫', 'mao1', 'cat'),
      {
        ...phraseInput('你好', 'ni3 hao3', 'hello'),
        segments: [
          segmentInput('你', 'ni3', 'you', 0, 'pronoun'),
          segmentInput('好', 'hao3', 'good', 1, 'adjective'),
        ],
      },
    ],
  })
})

async function search(user: TestUser, query: string) {
  const { status, body } = await user.request<Phrase[]>(
    'GET',
    `/dictionary/search?q=${encodeURIComponent(query)}`,
  )
  expect(status).toBe(200)
  return body
}

describe('search', () => {
  test.each([
    ['猫', '猫'],
    ['mao1', '猫'],
    ['mao', '猫'],
    ['cat', '猫'],
    ['hello', '你好'],
  ])('finds %s', async (query, expected) => {
    const results = await search(alice, query)
    expect(results.map((phrase) => phrase.charText)).toContain(expected)
  })

  test.each(['', '   '])('returns nothing for a blank query', async (query) => {
    expect(await search(alice, query)).toEqual([])
  })

  test.each(['"', 'cat AND', "it's", '*', '-', 'a:b'])(
    'treats %s as text, not as search syntax',
    async (query) => {
      expect(await search(alice, query)).toBeArray()
    },
  )

  test('marks phrases that are in the library of the current user only', async () => {
    const [cat] = await search(alice, '猫')
    expect(cat.hasFlashcards).toBe(false)
    await alice.request('POST', '/flashcards', { phraseId: cat.id })

    expect((await search(alice, '猫'))[0].hasFlashcards).toBe(true)
    expect((await search(bob, '猫'))[0].hasFlashcards).toBe(false)
  })
})

describe('phrases', () => {
  test('are created once per key', async () => {
    const add = () =>
      bob.request<PhraseId[]>('POST', '/dictionary/phrases', {
        phrases: [phraseInput('狗', 'gou3', 'dog')],
      })
    const first = await add()
    const second = await add()
    expect(first.body).toHaveLength(1)
    expect(second.body).toEqual(first.body)
  })

  test('keep their ordered segments', async () => {
    const [hello] = await search(alice, '你好')
    expect(hello.segments.map((s) => [s.charText, s.pos])).toEqual([
      ['你', 'pronoun'],
      ['好', 'adjective'],
    ])
  })

  test('keep and reorder segments when updated', async () => {
    const key = PhrasesService.getKey('你好', 'ni3 hao3')
    const updated = await PhrasesService.updatePhrase(key, {
      segments: [
        segmentInput('好', 'hao3', 'good', 0, 'adjective'),
        segmentInput('你', 'ni3', 'you', 1, 'pronoun'),
      ],
    })
    expect(updated?.segments.map((s) => s.charText)).toEqual(['好', '你'])
  })
})
