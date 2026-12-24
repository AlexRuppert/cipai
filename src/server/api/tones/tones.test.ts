import { ORIGINAL_SOURCE } from '@/server/db/schema'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import type { TonesDto } from './tones.schema'

// Characters that no other test uses.
const WORDS = [
  ['蜻蜓', 'qing1ting2', 'dragonfly', 5001],
  ['蚂蚁', 'ma3yi3', 'ant', 9001],
  ['蜈', 'wu2', 'centipede', 5002],
  ['蜈', 'wu4', 'invented second reading', 5003],
  ['蝙蝠侠', 'bian1fu2xia2', 'Batman', 5004],
  ['蟋蟀', 'xi1shuai4', 'surname Xi', 5005],
  ['蝌蚪', 'ke1dou3', 'tadpole', 9002],
] as const

const ids: Record<string, number> = {}
let alice: TestUser
let bob: TestUser

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const added = await PhrasesService.addPhrases([
    ...WORDS.map(([charText, pinyin, definition, rank]) => ({
      ...phraseInput(charText, pinyin, definition),
      rank,
      source: ORIGINAL_SOURCE,
    })),
    {
      ...phraseInput('蜘蛛', 'zhi1zhu1', 'spider, of AI'),
      rank: 5006,
      source: 'LLM',
    },
  ])
  for (const { id, key } of added) ids[key.split('-')[0]!] = id
  for (const name of ['蚂蚁', '蜘蛛', '蜈'])
    await alice.request('POST', '/flashcards', { phraseId: ids[name] })
})

async function words(user: TestUser) {
  const { body } = await user.request<TonesDto.Word[]>('GET', '/tones/words')
  return Object.fromEntries(
    body
      .filter(({ charText }) => charText in ids)
      .map(({ charText, isOwn }) => [charText, isOwn]),
  )
}

test('gives words of the own library and frequent ones, if they can be asked fairly', async () => {
  // not: two readings, three syllables, a name, tones by AI, rare and not in the library
  expect(await words(alice)).toEqual({ 蚂蚁: true, 蜻蜓: false })
  expect(await words(bob)).toEqual({ 蜻蜓: false })
})

test('changes no schedule', async () => {
  const cards = async () => (await alice.request('GET', '/flashcards')).body
  const before = await cards()
  await words(alice)
  expect(await cards()).toEqual(before)
})
