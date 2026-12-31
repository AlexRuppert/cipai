import { CharactersService } from './characters/characters.service'
import {
  createUser,
  phraseInput,
  segmentInput,
  type TestUser,
} from '@/test/api'
import { LIMITS } from '@/lib/dictionary/entry-content'
import { beforeAll, describe, expect, test } from 'bun:test'
import type { PhraseDto } from './phrases/phrases.schema'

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

  test('say which of their parts are in the own library', async () => {
    const partsFor = async (user: TestUser) => {
      const [hello] = await search(user, '你好')
      const { body } = await user.request<{
        words: { charText: string; segments: Phrase['segments'] }[]
      }>('POST', '/reader', { text: '你好' })
      const inText = body.words.find(({ charText }) => charText === '你好')!
      return [hello!, inText].map(({ segments }) =>
        segments.map(({ hasFlashcards }) => hasFlashcards),
      )
    }
    const [you] = (await search(alice, '你好'))[0]!.segments
    await alice.request('POST', '/flashcards', { phraseId: you!.id })
    expect(await partsFor(alice)).toEqual([
      [true, false],
      [true, false],
    ])
    expect(await partsFor(bob)).toEqual([
      [false, false],
      [false, false],
    ])
  })
  test('keep their ordered segments', async () => {
    const [hello] = await search(alice, '你好')
    expect(hello.segments.map((s) => [s.charText, s.pos])).toEqual([
      ['你', 'pronoun'],
      ['好', 'adjective'],
    ])
  })

  const text = (length: number) => 'a'.repeat(length)
  const example = { charText: '龙。', pinyinText: 'long2', translation: 'x' }
  const add = async (charText: string, changes: object) => {
    const phrase = { ...phraseInput(charText, 'long2', 'dragon'), ...changes }
    const { status } = await alice.request('POST', '/dictionary/phrases', {
      phrases: [phrase],
    })
    return status
  }

  const tooLong: [string, object][] = [
    ['Hanzi', { charText: '龙'.repeat(LIMITS.hanzi + 1) }],
    ['pinyin', { pinyinText: text(LIMITS.pinyin + 1) }],
    ['meaning', { definitions: [text(LIMITS.definition + 1)] }],
    [
      'list of meanings',
      { definitions: Array(LIMITS.definitions + 1).fill('x') },
    ],
    ['measure word', { measureWord: text(LIMITS.measureWord + 1) }],
    [
      'example sentence',
      { example: { ...example, charText: text(LIMITS.sentence + 1) } },
    ],
    [
      'example pinyin',
      { example: { ...example, pinyinText: text(LIMITS.pinyin + 1) } },
    ],
    [
      'example translation',
      { example: { ...example, translation: text(LIMITS.translation + 1) } },
    ],
  ]
  test.each(tooLong)('are refused with a too long %s', async (_, changes) => {
    expect(await add('龙', changes)).toBe(422)
    const segment = { ...segmentInput('龙', 'long2', 'dragon', 0), ...changes }
    expect(await add('龙龙', { segments: [segment] })).toBe(422)
    expect(await search(alice, '龙')).toEqual([])
  })

  test('are refused with too many parts', async () => {
    const segments = Array.from({ length: LIMITS.segments + 1 }, (_, index) =>
      segmentInput('虎', 'hu3', 'tiger', index),
    )
    expect(await add('虎虎', { segments })).toBe(422)
    expect(await search(alice, '虎')).toEqual([])
  })

  test('are saved when exactly as long as allowed', async () => {
    const charText = '凤'.repeat(LIMITS.hanzi)
    const status = await add(charText, {
      definitions: Array.from({ length: LIMITS.definitions }, (_, index) =>
        String(index).padStart(LIMITS.definition, 'a'),
      ),
      measureWord: text(LIMITS.measureWord),
      example: {
        ...example,
        charText: '凤'.repeat(LIMITS.sentence),
        translation: text(LIMITS.translation),
      },
    })
    expect(status).toBe(200)
    const [saved] = await search(alice, charText)
    expect(saved.definitions).toHaveLength(LIMITS.definitions)
  })
})

test.each([[['   ']], [[]]])(
  'looking up blank characters %j returns nothing',
  async (items) => {
    await CharactersService.addCharacters([
      { char: '空', trad: '空', pinyin: 'kong1', definitions: ['empty'] },
    ])
    expect(await CharactersService.getCharacters(items)).toEqual([])
  },
)

test('characters are found by key, Hanzi and pinyin together', async () => {
  await CharactersService.addCharacters([
    { char: '山', trad: '山', pinyin: 'shan1', definitions: ['mountain'] },
    { char: '火', trad: '火', pinyin: 'huo3', definitions: ['fire'] },
    { char: '林', trad: '林', pinyin: 'lin2', definitions: ['forest'] },
    { char: '石', trad: '石', pinyin: 'shi2', definitions: ['stone'] },
  ])
  const found = await CharactersService.getCharacters([
    '山-shan1',
    '火',
    'lin2',
    'shi',
  ])
  expect(found.map(({ char }) => char).sort()).toEqual(
    ['山', '火', '林', '石'].sort(),
  )
})

test('adding characters reports how many were processed', async () => {
  const characters = Array.from({ length: 150 }, (_, index) => ({
    char: String.fromCodePoint(0x5000 + index),
    trad: '',
    pinyin: 'ce4',
    definitions: ['test'],
  }))
  expect(await CharactersService.addCharacters(characters)).toBe(150)
})

describe('the memory aid of a character', () => {
  const read = async (user: TestUser) => {
    const { body } = await user.request<
      { key: string; memoryAid: string | null }[]
    >('GET', `/dictionary/characters?q=${encodeURIComponent('休')}`)
    return body.map(({ key, memoryAid }) => [key, memoryAid])
  }
  const save = (key: string, memoryAid: string | null) =>
    alice.request('PUT', '/dictionary/characters/memory-aid', {
      key,
      memoryAid,
    })
  const seed = [
    { char: '休', trad: '休', pinyin: 'xiu1', definitions: ['to rest'] },
    { char: '休', trad: '休', pinyin: 'xu3', definitions: ['other reading'] },
  ]
  beforeAll(() => CharactersService.addCharacters(seed))

  test('belongs to one reading, is seen by everyone and survives seeding', async () => {
    expect((await save('休-xiu1', ' A person 亻\n at a tree. ')).status).toBe(
      200,
    )
    const expected = [
      ['休-xiu1', 'A person 亻 at a tree.'],
      ['休-xu3', null],
    ]
    expect(await read(bob)).toEqual(expected)
    await CharactersService.addCharacters(seed, true)
    expect(await read(bob)).toEqual(expected)

    await save('休-xiu1', null)
    expect((await read(bob))[0]).toEqual(['休-xiu1', null])
  })

  test('is refused if unusable or without a character', async () => {
    expect((await save('休-xiu1', ' ')).status).toBe(422)
    expect((await save('休-xiu1', 'a'.repeat(201))).status).toBe(422)
    expect((await save('没-mei2', 'aid')).status).toBe(404)
  })
})

describe('the word family of a character', () => {
  const family = {
    meaning: 'a row or line of business',
    words: [
      { charText: '银行', pinyinText: 'yin2hang2', literal: 'silver firm' },
      { charText: '行业', pinyinText: 'hang2ye4', literal: 'line of trade' },
    ],
  }
  const seed = [
    { char: '行', trad: '行', pinyin: 'hang2', definitions: ['row'] },
    { char: '行', trad: '行', pinyin: 'xing2', definitions: ['to walk'] },
  ]
  const read = async (user: TestUser) => {
    const { body } = await user.request<{ key: string; wordFamily: unknown }[]>(
      'GET',
      `/dictionary/characters?q=${encodeURIComponent('行')}`,
    )
    return Object.fromEntries(body.map((item) => [item.key, item.wordFamily]))
  }
  const save = (key: string, wordFamily: unknown) =>
    alice.request('PUT', '/dictionary/characters/word-family', {
      key,
      wordFamily,
    })
  beforeAll(() => CharactersService.addCharacters(seed))

  test('belongs to one reading, is seen by everyone and survives seeding', async () => {
    expect((await save('行-hang2', family)).status).toBe(200)
    const expected = { '行-hang2': family, '行-xing2': null }
    expect(await read(bob)).toEqual(expected)
    await CharactersService.addCharacters(seed, true)
    expect(await read(bob)).toEqual(expected)

    await save('行-hang2', null)
    expect((await read(bob))['行-hang2']).toBeNull()
  })

  test('is refused if unusable or without a character', async () => {
    for (const unusable of [
      'text',
      { ...family, meaning: '' },
      { ...family, meaning: 'x'.repeat(201) },
      { ...family, words: family.words.slice(1) },
      { ...family, words: Array(5).fill(family.words[0]) },
      { ...family, words: [family.words[0], { charText: '行业' }] },
    ])
      expect((await save('行-xing2', unusable)).status).toBe(422)
    expect((await read(bob))['行-xing2']).toBeNull()
    expect((await save('没-mei2', family)).status).toBe(404)
  })
})
