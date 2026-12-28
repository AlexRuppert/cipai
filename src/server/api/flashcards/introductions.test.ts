import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import type { FlashcardDto } from './flashcards.schema'

// Characters that no other test uses.
const WORDS = [
  ['蜻蜓', 'qing1ting2', 'dragonfly'],
  ['蜻', 'qing1', 'only the first half'],
  ['蝴蝶', 'hu2die2', 'butterfly'],
  ['蜈蚣', 'wu2gong1', 'centipede'],
  ['蜘蛛', 'zhi1zhu1', 'spider'],
  ['豆娘', 'dou4niang2', 'Dragonfly (small)'],
] as const

let alice: TestUser
let bob: TestUser
/** Ids of Alice's flashcards. */
const cards: Record<string, number> = {}

const introduce = async (user: TestUser, ids: number[]) =>
  (
    await user.request<FlashcardDto.Output.Introductions>(
      'POST',
      '/flashcards/introductions',
      { ids },
    )
  ).body

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const added = await PhrasesService.addPhrases(
    WORDS.map(([charText, pinyin, definition]) =>
      phraseInput(charText, pinyin, definition),
    ),
  )
  for (const { id, key } of added) {
    const { body } = await alice.request<{ id: number }>(
      'POST',
      '/flashcards',
      { phraseId: id },
    )
    cards[key.split('-')[0]!] = body.id
  }
  await CharactersService.addCharacterComponents([
    {
      char: '蜻',
      decomposition: ['虫', '青'],
      allDecompositionItems: ['虫', '青', '月'],
    },
    { char: '蜓', decomposition: ['虫', '丿'] },
    {
      char: '虫',
      definition: '"insect" radical in Chinese characters (Kangxi radical 142)',
    },
    { char: '青', definition: 'green' },
  ])
})

test('gives wrong meanings that are clearly wrong', async () => {
  const [word] = await introduce(alice, [cards['蜻蜓']!])
  expect(word!.id).toBe(cards['蜻蜓']!)
  expect(word!.wrongMeanings).toHaveLength(3)
  const texts = word!.wrongMeanings.flat().map((text) => text.toLowerCase())
  expect(texts.filter((text) => text.startsWith('dragonfly'))).toEqual([])
})

test('gives new characters with their parts, and parts that are wrong', async () => {
  const [word] = await introduce(alice, [cards['蜻蜓']!])
  expect(word!.characters).toMatchObject([
    {
      char: '蜻',
      pinyin: 'qing1',
      parts: [
        { char: '虫', definition: 'insect' },
        { char: '青', definition: 'green' },
      ],
    },
    // a stroke is no part to choose
    { char: '蜓', parts: [{ char: '虫' }], wrongParts: [] },
  ])
  const { wrongParts } = word!.characters[0]!
  expect(wrongParts).toHaveLength(3)
  for (const part of ['虫', '青', '月']) expect(wrongParts).not.toContain(part)
})

test('leaves out a character that was met in another word', async () => {
  const { body } = await alice.request<FlashcardDto.Output.Get>(
    'GET',
    `/flashcards/${cards['蜻']}`,
  )
  const read = body.directions.find((d) => d.direction === 'hanzi_to_meaning')!
  const rated = await alice.request(
    'POST',
    `/flashcards/${cards['蜻']}/reviews`,
    {
      ratings: [
        {
          direction: read.direction,
          rating: 'good',
          reps: read.reps,
          lastReview: read.lastReview,
        },
      ],
    },
  )
  expect(rated.status).toBe(200)
  const [word] = await introduce(alice, [cards['蜻蜓']!])
  expect(word!.characters.map(({ char }) => char)).toEqual(['蜓'])
})

test('says nothing about the cards of somebody else', async () => {
  expect(await introduce(bob, Object.values(cards))).toEqual([])
})
