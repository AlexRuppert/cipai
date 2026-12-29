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
  // sounds the same as the first one
  ['青亭', 'qing1 ting2', 'green pavilion'],
  ['豆娘', 'dou4niang2', 'Dragonfly (small)'],
] as const

let alice: TestUser
let bob: TestUser
/** Ids of Alice's flashcards. */
const cards: Record<string, number> = {}

const introduce = async (user: TestUser, ids: number[], isPractice = false) =>
  (
    await user.request<FlashcardDto.Output.Introductions>(
      'POST',
      '/flashcards/introductions',
      { ids, isPractice },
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
  expect(word!.wrongWords).toHaveLength(3)
  const texts = word!.wrongWords
    .flatMap(({ definitions }) => definitions)
    .map((text) => text.toLowerCase())
  const others = word!.wrongWords.map(({ charText }) => charText)
  expect(others).not.toContain('蜻蜓')
  expect(others).not.toContain('青亭')
  expect(texts.filter((text) => text.startsWith('dragonfly'))).toEqual([])
})

test('a wrong meaning is one that AI picked for its word', async () => {
  const [{ id } = { id: 0 }] = await PhrasesService.addPhrases([
    {
      ...phraseInput('蝌蚪', 'ke1dou3', 'a'),
      definitions: ['a', 'b', 'tadpole'],
    },
  ])
  const carol = await createUser()
  const phraseIds = await PhrasesService.getPhraseIdsFromKeys([
    '蝴蝶-hu2die2',
    '蜈蚣-wu2gong1',
    '蜘蛛-zhi1zhu1',
  ])
  const ids: number[] = []
  for (const phraseId of [...phraseIds.map((phrase) => phrase.id), id]) {
    const { body } = await carol.request<{ id: number }>(
      'POST',
      '/flashcards',
      {
        phraseId,
      },
    )
    ids.push(body.id)
  }
  await carol.request('PUT', '/dictionary/phrases/explanation', {
    key: '蝌蚪-ke1dou3',
    explanation: { usage: 'x', mainMeanings: ['tadpole'] },
  })
  const [asked] = await introduce(carol, ids)
  expect(
    asked!.wrongWords.find(({ charText }) => charText === '蝌蚪')?.definitions,
  ).toEqual(['tadpole'])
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
      roles: [
        { char: '虫', role: 'meaning', pinyin: null },
        { char: '青', role: 'sound', pinyin: 'qing1' },
      ],
      relatives: null,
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
  expect(word!.characters[0]!.relatives).toEqual({
    role: 'meaning',
    part: '虫',
    characters: [{ char: '蜻', pinyin: 'qing1' }],
  })
  expect(word!.related).toMatchObject([
    {
      charText: '蜻',
      pinyinText: 'qing1',
      definitions: ['only the first half'],
    },
  ])
  expect(word!.isGuessable).toBe(false)
  // the word itself is no help, but its only character is known now
  const [known] = await introduce(alice, [cards['蜻']!])
  expect(known).toMatchObject({ related: [], isGuessable: true })
})

test('practice also asks about characters that were met', async () => {
  const [word] = await introduce(alice, [cards['蜻蜓']!], true)
  expect(word!.characters.map(({ char }) => char)).toEqual(['蜻', '蜓'])
  expect(word!.related).toEqual([])
})

test('does not link a new character to those of somebody else', async () => {
  const { body } = await bob.request<{ id: number }>('POST', '/flashcards', {
    phraseId: (
      await PhrasesService.getPhraseIdsFromKeys(['蜻蜓-qing1ting2'])
    )[0]!.id,
  })
  const [word] = await introduce(bob, [body.id])
  expect(word!.characters.map(({ relatives }) => relatives)).toEqual([
    null,
    null,
  ])
})

test('says nothing about the cards of somebody else', async () => {
  expect(await introduce(bob, Object.values(cards))).toEqual([])
})

test('what the user confused with a word is offered first, only to this user', async () => {
  const user = await createUser()
  const { body: found } = await user.request<{ id: number; key: string }[]>(
    'POST',
    '/dictionary/phrases',
    {
      phrases: [
        phraseInput('蚂蚁', 'ma3yi3', 'ant'),
        phraseInput('蚊帐', 'wen2zhang4', 'to hang a net'),
        phraseInput('海豚', 'hai3tun2', 'dolphin'),
        phraseInput('刺猬', 'ci4wei5', 'hedgehog'),
        phraseInput('松鼠', 'song1shu3', 'squirrel'),
      ],
    },
  )
  const cardOf: Record<string, number> = {}
  for (const { id, key } of found) {
    const text = key.split('-')[0]!
    // in the library, wrong answers are sure to be found
    if (text === '蚊帐') continue
    const { body } = await user.request<{ id: number }>('POST', '/flashcards', {
      phraseId: id,
    })
    cardOf[text] = body.id
  }
  const wrongTexts = async () =>
    (await introduce(user, [cardOf['蚂蚁']!]))[0]!.wrongWords.map(
      (w) => w.charText,
    )
  // a verb among nouns is otherwise the last choice
  expect(await wrongTexts()).not.toContain('蚊帐')
  const confused = (who: TestUser) =>
    who.request('PUT', '/training', {
      items: [
        {
          training: 'mix-ups',
          item: '蚂蚁|蚊帐',
          answers: [{ day: '2026-12-29', asked: '蚂蚁', isRight: false }],
          isSoon: false,
          isLeftOut: false,
        },
      ],
    })
  await confused(bob)
  expect(await wrongTexts()).not.toContain('蚊帐')
  await confused(user)
  expect((await wrongTexts())[0]).toBe('蚊帐')
})
