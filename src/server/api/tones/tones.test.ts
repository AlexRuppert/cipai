import { ORIGINAL_SOURCE } from '@/server/db/schema'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import { CharactersService } from '../dictionary/characters/characters.service'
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
  ['蝤蛴', 'qiu2qi2', 'grub', 9003],
  ['虬螭', 'qiu2qi4', 'invented, in other tones', 60000],
  ['蚯蜞', 'qiu1qi2', 'surname Qiu', 60001],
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

/** As after "Explain" on an entry without an example. */
const fillByAi = (user: TestUser, key: string) =>
  user.request('PUT', '/dictionary/phrases/explanation', {
    key,
    explanation: { usage: 'Explained.' },
    example: { charText: '好', pinyinText: 'hao3', translation: 'good' },
  })

test('keeps an original word when AI fills in an example', async () => {
  const { body } = await fillByAi(alice, '蜻蜓-qing1ting2')
  expect(body).toMatchObject({ source: 'LLM' })
  expect(await words(bob)).toEqual({ 蜻蜓: false })
})

test('gives words of the own library and frequent ones, if they can be asked fairly', async () => {
  // not: two readings, three syllables, a name, tones by AI, rare and not in the library
  expect(await words(alice)).toEqual({ 蚂蚁: true, 蜻蜓: false })
  expect(await words(bob)).toEqual({ 蜻蜓: false })
})

test('finds words with the same syllables in other tones', async () => {
  const alike = async (user: TestUser, ...names: string[]) => {
    const query = names.map((name) => `ids=${ids[name]}`).join('&')
    const { body } = await user.request<TonesDto.Alike>(
      'GET',
      `/tones/alike?${query}`,
    )
    return body.words.map(({ charText, isOwn }) => [charText, isOwn])
  }
  expect(await alike(alice, '蝤蛴')).toEqual([['虬螭', false]])
  expect(await alike(alice, '蝤蛴', '蜻蜓')).toEqual([['虬螭', false]])
  await bob.request('POST', '/flashcards', { phraseId: ids['虬螭'] })
  expect(await alike(bob, '蝤蛴')).toEqual([['虬螭', true]])
  expect(await alike(alice, '蝤蛴')).toEqual([['虬螭', false]])
})

test('finds characters that a voice says in only one way', async () => {
  const character = (char: string, pinyin: string, rank?: number) => ({
    char,
    trad: char,
    pinyin,
    definitions: ['invented'],
    rank,
  })
  await CharactersService.addCharacters([
    character('蝤', 'qiu2', 4001),
    character('虬', 'qiu2', 4002),
    character('螭', 'qi4', 4000),
    character('螭', 'chi1', 4000),
    character('蜞', 'qi4', 4003),
    character('蛴', 'qi1'),
  ])
  const { body } = await alice.request<TonesDto.Alike>(
    'GET',
    `/tones/alike?ids=${ids['蝤蛴']}`,
  )
  // not: a rarer one, one with two readings, one without a rank
  expect(body.chars).toEqual([
    { char: '蝤', pinyin: 'qiu2' },
    { char: '蜞', pinyin: 'qi4' },
  ])
  expect(body.written.toSorted()).toEqual(['qiu1qi2', 'qiu2qi2', 'qiu2qi4'])
})

test('changes no schedule', async () => {
  const cards = async () => (await alice.request('GET', '/flashcards')).body
  const before = await cards()
  await words(alice)
  expect(await cards()).toEqual(before)
})
