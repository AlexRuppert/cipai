import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import { ORIGINAL_SOURCE } from '@/server/db/schema'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import type { CharactersDto } from './characters.schema'

// Characters that no other test uses.
const WORDS = [
  ['枇杷', 'pi2pa5', 'loquat', 4001],
  ['杷林', 'pa2lin2', 'loquat grove', 4002],
  ['枇', 'pi3', 'invented second reading', 4003],
  ['耙', 'pa2', 'a harrow', 4004],
] as const

const ids: Record<string, number> = {}
let alice: TestUser
let bob: TestUser

const overview = async (user: TestUser) =>
  (await user.request<CharactersDto.Overview>('GET', '/characters')).body
const trainable = async (user: TestUser) =>
  (await user.request<CharactersDto.Trainable>('GET', '/characters/training'))
    .body
const round = async (user: TestUser, chars: string) =>
  (
    await user.request<CharactersDto.Round>(
      'GET',
      `/characters/training/round?chars=${encodeURIComponent(chars)}`,
    )
  ).body
const known = async (user: TestUser) =>
  (await user.request<CharactersDto.Known>('GET', '/characters/known')).body
const find = <T extends { char: string }>(
  { characters }: { characters: T[] },
  char: string,
) => characters.find((character) => character.char === char)

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  const added = await PhrasesService.addPhrases(
    WORDS.map(([charText, pinyin, definition, rank]) => ({
      ...phraseInput(charText, pinyin, definition),
      rank,
      source: ORIGINAL_SOURCE,
    })),
  )
  for (const { id, key } of added) ids[key.split('-')[0]!] = id
  await CharactersService.addCharacters(
    [
      { char: '枇', pinyin: 'pi2', definitions: ['surname Pi', 'loquat'] },
      { char: '杷', pinyin: 'pa2', definitions: ['loquat tree'] },
      { char: '耙', pinyin: 'pa2', definitions: ['harrow'] },
    ].map((character, i) => ({
      ...character,
      trad: character.char,
      rank: 900_001 + i,
    })),
  )
  await CharactersService.addCharacterComponents(
    ['枇', '杷', '耙'].map((char) => ({ char, decomposition: ['禾巴', char] })),
  )
})

test('shows the characters of the own words, known from one known word', async () => {
  await alice.request('PUT', '/reader/known', {
    phraseIds: [ids['枇杷']],
    isKnown: true,
  })
  await alice.request('POST', '/flashcards', { phraseId: ids['杷林'] })

  const result = await overview(alice)
  expect(result.characters.map(({ char }) => char).toSorted()).toEqual(
    ['枇', '杷', '林'].toSorted(),
  )
  expect(find(result, '枇')).toEqual({
    char: '枇',
    isKnown: true,
    isReviewed: true,
    place: expect.any(Number),
    readings: [{ pinyin: 'pi2', isKnown: true }],
    others: ['pi3'],
  })
  expect(find(result, '林')).toMatchObject({
    isKnown: false,
    isReviewed: false,
  })
  expect(result.next).toContainEqual({
    char: '耙',
    pinyin: 'pa2',
    definitions: ['harrow'],
  })
})

test('trains only characters whose words were reviewed or marked as known', async () => {
  expect(await trainable(alice)).toEqual([
    { char: '枇', isKnown: true },
    { char: '杷', isKnown: true },
  ])
})

test('asks about the chosen characters of the own words', async () => {
  const result = await round(alice, '杷枇耙')
  const characters = result.questions.map(({ character }) => character)
  // 耙 is in no word of the user
  expect(characters).toEqual([
    {
      char: '杷',
      // the neutral tone of 枇杷 is not a reading of its own
      readings: [
        {
          pinyin: 'pa2',
          isKnown: true,
          definitions: ['loquat tree'],
          wordIds: [ids['枇杷']!, ids['杷林']!],
        },
      ],
      others: [],
    },
    {
      char: '枇',
      readings: [
        {
          pinyin: 'pi2',
          isKnown: true,
          definitions: ['loquat'],
          wordIds: [ids['枇杷']!],
        },
      ],
      others: ['pi3'],
    },
  ])
  expect(result.words.map(({ id }) => id).toSorted()).toEqual(
    [ids['枇杷']!, ids['杷林']!].toSorted(),
  )
})

test('explains every wrong answer', async () => {
  const user = await createUser()
  await user.request('PUT', '/reader/known', {
    phraseIds: Object.values(ids),
    isKnown: true,
  })
  // which kind is asked depends on luck
  for (let i = 0; i < 20; i++) {
    const { questions, glosses } = await round(user, '枇杷')
    const options = questions.flatMap((q) => ('options' in q ? q.options : []))
    const explained = new Set(glosses.map(({ char }) => char))
    for (const char of ['枇', '杷', '耙'])
      if (options.includes(char)) expect(explained).toContain(char)
  }
})

test('asks how a character is read only from others that the user has met', async () => {
  const added = await PhrasesService.addPhrases(
    [
      ['蜡', 'la4', 'wax'],
      ['蝗', 'huang2', 'locust'],
      ['凰', 'huang2', 'phoenix'],
    ].map(([char, pinyin, meaning]) => phraseInput(char!, pinyin!, meaning!)),
  )
  await CharactersService.addCharacters(
    ['guang1', 'tang2', 'lang2', 'pa1'].map((pinyin, i) => ({
      char: '龘靐齉爩'[i]!,
      trad: '龘靐齉爩'[i]!,
      pinyin,
      definitions: ['test'],
      rank: 900 + i,
    })),
  )
  const know = (user: TestUser, chars: string) =>
    user.request('PUT', '/reader/known', {
      phraseIds: added
        .filter(({ key }) => chars.includes(key[0]!))
        .map(({ id }) => id),
      isKnown: true,
    })
  const [user, other] = [await createUser(), await createUser()]
  await know(user, '蝗')
  await know(other, '蝗凰')
  const soundsOf = async (asker: TestUser) => {
    const rounds = await Promise.all(
      Array.from({ length: 30 }, () => round(asker, '蝗')),
    )
    return rounds
      .flatMap(({ questions }) => questions)
      .filter((question) => question.kind === 'sound')
  }
  expect(await soundsOf(user)).toEqual([])
  const [question] = await soundsOf(other)
  expect(question).toMatchObject({
    pinyin: 'huang2',
    part: { char: '皇', pinyin: 'huang2' },
    relative: { char: '凰', pinyin: 'huang2' },
  })
  expect(question!.options).toContain('huang2')
})

test('explains common parts with characters of the user first', async () => {
  // 口 is only in a part of 路
  await CharactersService.addCharacterComponents([
    { char: '路', decomposition: ['足', '各'], allDecompositionItems: ['口'] },
  ])
  const [word] = await PhrasesService.addPhrases([
    phraseInput('海蜇', 'hai3zhe2', 'jellyfish'),
  ])
  const [user, other] = [await createUser(), await createUser()]
  await user.request('POST', '/flashcards', { phraseId: word!.id })
  const partsFor = async (asker: TestUser) =>
    (await asker.request<CharactersDto.Parts>('GET', '/characters/parts')).body
  const exampleOf = (parts: CharactersDto.Parts, part: string) =>
    parts.find(({ char }) => char === part)!.examples[0]!.char
  expect(exampleOf(await partsFor(user), '氵')).toBe('海')
  expect(exampleOf(await partsFor(other), '氵')).toBe('洗')
  // which ones are chosen depends on luck
  for (let i = 0; i < 20; i++) {
    const parts = await partsFor(user)
    const wrongOf = (part: string) =>
      parts
        .find(({ char }) => char === part)!
        .wrong.map(({ char }) => char)
        .join('')
    expect(parts.every(({ wrong }) => wrong.length >= 3)).toBe(true)
    expect(wrongOf('口')).not.toMatch(/[路国说饭]/)
    expect(wrongOf('亻')).not.toMatch(/[妈姐]/)
  }
})

test('names the characters that are known, for the hint in other words', async () => {
  expect(await known(alice)).toEqual([
    { char: '枇', readings: [{ pinyin: 'pi2', word: '枇杷' }] },
    { char: '杷', readings: [{ pinyin: 'pa5', word: '枇杷' }] },
  ])
})

test('shows nothing of another user', async () => {
  const result = await overview(bob)
  expect(result.characters).toEqual([])
  expect(await trainable(bob)).toEqual([])
  expect(await round(bob, '枇杷')).toEqual({
    questions: [],
    words: [],
    glosses: [],
  })
  expect(await known(bob)).toEqual([])
  expect(result.next.map(({ char }) => char)).toContain('枇')
  expect((await overview(alice)).next.map(({ char }) => char)).not.toContain(
    '枇',
  )
})

test('does not count a word that was reviewed once as known', async () => {
  const user = await createUser()
  const { body } = await user.request<{ id: number }>('POST', '/flashcards', {
    phraseId: ids['杷林'],
  })
  await user.request('POST', `/flashcards/${body.id}/reviews`, {
    ratings: ['hanzi_to_meaning', 'hanzi_to_pinyin'].map((direction) => ({
      direction,
      rating: 'good',
      reps: 0,
    })),
  })
  expect(find(await overview(user), '林')).toMatchObject({
    isKnown: false,
    isReviewed: true,
  })
  expect(await known(user)).toEqual([])
})

test('changes no schedule', async () => {
  const cards = async () => (await alice.request('GET', '/flashcards')).body
  const before = await cards()
  await overview(alice)
  await trainable(alice)
  await round(alice, '枇杷')
  await known(alice)
  expect(await cards()).toEqual(before)
})
