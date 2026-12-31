import { ORIGINAL_SOURCE } from '@/server/db/schema'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import type { ListeningDto } from './listening.schema'

const WORDS = [
  ['会长', 'hui4zhang3', 'chairman', 5001, ORIGINAL_SOURCE],
  ['会场', 'hui4chang3', 'meeting place', 5002, ORIGINAL_SOURCE],
  ['蟑鱼', 'zhang1yu2', 'rare, only in one library', 60_000, ORIGINAL_SOURCE],
  ['江鱼', 'jiang1yu2', 'river fish', 5003, ORIGINAL_SOURCE],
  ['担信', 'dan1xin1', 'invented', 60_001, ORIGINAL_SOURCE],
  ['当心', 'dang1xin1', 'to take care', 5004, ORIGINAL_SOURCE],
  ['诗人', 'shi1ren2', 'poet', 5005, ORIGINAL_SOURCE],
  ['私人', 'si1ren2', 'private, but by AI', 999_999, 'LLM'],
] as const

let alice: TestUser
let bob: TestUser

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const added = await PhrasesService.addPhrases(
    WORDS.map(([charText, pinyin, definition, rank, source]) => ({
      ...phraseInput(charText, pinyin, definition),
      rank,
      source,
    })),
  )
  for (const { id, key } of added)
    if (/^(蟑鱼|私人)/.test(key))
      await alice.request('POST', '/flashcards', { phraseId: id })
})

async function pairs(user: TestUser) {
  const { body } = await user.request<ListeningDto.Pair[]>(
    'GET',
    '/listening/pairs',
  )
  return body.map(({ contrast, words }) => [
    contrast,
    ...words.map(({ charText, isOwn }) => charText + (isOwn ? '*' : '')),
  ])
}

test('gives frequent words that differ in one sound, and those of the own library', async () => {
  // not: rare words of nobody, and pinyin by AI
  expect(await pairs(bob)).toEqual([['zh-ch', '会长', '会场']])
  expect(await pairs(alice)).toEqual([
    ['zh-j', '蟑鱼*', '江鱼'],
    ['zh-ch', '会长', '会场'],
  ])
})
