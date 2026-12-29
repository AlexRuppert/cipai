import { removeAccount } from '@/server/admin/management'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { rawDb } from '@/server/db/connection'
import { findOrphans } from '@/server/db/orphans'
import {
  createUser,
  phraseInput,
  segmentInput,
  type TestUser,
} from '@/test/api'
import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { PhraseMaintenance } from './phraseMaintenance'
import type { PhraseDto } from './phrases.schema'
import { PhrasesService } from './phrases.service'

type Phrase = PhraseDto.Output.Get
type Flashcard = FlashcardDto.Output.Get

let alice: TestUser
let bob: TestUser

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
})

afterEach(() => {
  expect(findOrphans()).toEqual([])
  // fails if the search index differs from the phrases
  rawDb.run(
    "INSERT INTO phrases_definitions_fts (phrases_definitions_fts, rank) VALUES ('integrity-check', 1)",
  )
})

const ai = (charText: string, pinyinText: string, definition: string) => ({
  ...phraseInput(charText, pinyinText, definition),
  source: 'LLM',
})

/** Directly, because entries added through the API are never original ones. */
async function addPhrase(phrase: PhraseDto.Input.Post) {
  const added = await PhrasesService.addPhrases([phrase])
  const key = PhrasesService.getKey(phrase.charText, phrase.pinyinText)
  return added.find((item) => item.key === key)!
}

async function addCard(user: TestUser, phraseId: number) {
  const { status, body } = await user.request<Flashcard>(
    'POST',
    '/flashcards',
    { phraseId },
  )
  expect(status).toBe(200)
  return body
}

async function found(query: string) {
  const { body } = await alice.request<Phrase[]>(
    'GET',
    `/dictionary/search?q=${encodeURIComponent(query)}`,
  )
  return body.map((phrase) => phrase.charText)
}

const exists = async (key: string) =>
  (await PhrasesService.getPhraseIdsFromKeys([key])).length > 0

describe('an explanation by AI', () => {
  const explanation = {
    usage: 'For facts.',
    mainMeanings: ['x'],
    similar: [
      { charText: '认识', pinyinText: 'ren4shi5', difference: 'For people.' },
    ],
  }
  const example = { charText: '好', pinyinText: 'hǎo', translation: 'good' }
  const save = (user: TestUser, body: object) =>
    user.request<Phrase>('PUT', '/dictionary/phrases/explanation', body)
  async function load(key: string) {
    const { body } = await bob.request<Phrase[]>(
      'GET',
      `/dictionary/phrases?q=${encodeURIComponent(key)}`,
    )
    return body[0]
  }

  test('is seen by everyone, who can replace and delete it', async () => {
    const { key } = await addPhrase(phraseInput('释一', 'shi4 yi1', 'x'))
    expect((await load(key)).explanation).toBeNull()
    expect((await save(alice, { key, explanation })).body).toMatchObject({
      explanation,
    })
    // an explanation alone does not make an original entry one of AI
    expect(await load(key)).toMatchObject({ explanation, source: 'CC-CEDICT' })

    await save(bob, { key, explanation: { usage: 'Other.' } })
    expect((await load(key)).explanation).toEqual({ usage: 'Other.' })
    await save(bob, { key, explanation: null })
    expect((await load(key)).explanation).toBeNull()
  })

  test('fills only what the entry lacks, which can then be corrected', async () => {
    const { key } = await addPhrase(phraseInput('释二', 'shi4 er4', 'x'))
    const { body } = await save(alice, {
      key,
      explanation,
      example,
      measureWord: '个',
    })
    const filled = {
      source: 'LLM',
      measureWord: '个',
      example: { ...example, pinyinText: 'hao3' },
    }
    expect(body).toMatchObject(filled)

    await save(bob, {
      key,
      explanation,
      example: { ...example, translation: 'changed' },
      measureWord: '只',
    })
    expect(await load(key)).toMatchObject(filled)

    const from = { definitions: ['x'], ...body, measureWord: '个' }
    const { status } = await bob.request(
      'PUT',
      '/dictionary/phrases/correction',
      {
        key,
        from: {
          definitions: from.definitions,
          example: from.example,
          measureWord: '个',
        },
        changes: { measureWord: '只' },
      },
    )
    expect(status).toBe(200)
  })

  test('stays when only an example is added', async () => {
    const { key } = await addPhrase(phraseInput('释六', 'shi4 liu4', 'x'))
    await save(alice, { key, explanation })
    expect((await save(bob, { key, example })).body).toMatchObject({
      explanation,
      example: { charText: '好' },
      source: 'LLM',
    })
    const other = { ...example, translation: 'changed' }
    expect((await save(bob, { key, example: other })).body).toMatchObject({
      explanation,
      example: { translation: 'good' },
    })
  })

  test('keeps the source if the entry has everything', async () => {
    const { key } = await addPhrase({
      ...phraseInput('释三', 'shi4 san1', 'x'),
      example,
      measureWord: '个',
    })
    await save(alice, { key, explanation, example, measureWord: '只' })
    expect(await load(key)).toMatchObject({
      source: 'CC-CEDICT',
      measureWord: '个',
    })
  })

  test('is refused for missing entries and unusable contents', async () => {
    const { key } = await addPhrase(phraseInput('释四', 'shi4 si4', 'x'))
    expect((await save(alice, { key: 'none', explanation })).status).toBe(404)
    for (const body of [
      { explanation: { usage: '' } },
      { explanation: { usage: 'x'.repeat(10_000) } },
      { explanation: { ...explanation, similar: 'text' } },
      { explanation, example: { ...example, translation: '' } },
      { explanation, measureWord: 'x'.repeat(1000) },
    ]) {
      expect((await save(alice, { key, ...body })).status).toBe(422)
    }
    expect((await load(key)).explanation).toBeNull()
  })

  test('cannot be set when an entry is added', async () => {
    await alice.request('POST', '/dictionary/phrases', {
      phrases: [{ ...ai('释五', 'shi4 wu3', 'x'), rank: 1, explanation }],
    })
    expect(await load('释五-shi4wu3')).toMatchObject({
      explanation: null,
      rank: 999_999,
    })
  })
})

describe('what AI says about an example', () => {
  const example = {
    charText: '他把门关上了。',
    pinyinText: 'x',
    translation: 'y',
  }
  const explanation = {
    translation: 'He closed the door.',
    grammar: [
      {
        pattern: '把 + object',
        explanation: 'Moves it forward.',
        point: 'ba',
      },
    ],
  }
  const sentence = example.charText
  const save = (user: TestUser, body: object) =>
    user.request('PUT', '/dictionary/phrases/example-explanation', body)
  const load = async (key: string) =>
    (
      await bob.request<Phrase[]>(
        'GET',
        `/dictionary/phrases?q=${encodeURIComponent(key)}`,
      )
    ).body[0]

  test('is shared, and does not change the source of the entry', async () => {
    const { key } = await addPhrase({
      ...phraseInput('例一', 'li4 yi1', 'x'),
      example,
    })
    expect((await load(key)).exampleExplanation).toBeNull()
    expect((await save(alice, { key, sentence, explanation })).status).toBe(200)
    expect(await load(key)).toMatchObject({
      exampleExplanation: { ...explanation, sentence },
      source: 'CC-CEDICT',
    })
    await save(bob, { key, sentence, explanation: null })
    expect((await load(key)).exampleExplanation).toBeNull()
  })

  test('is refused for another sentence and unusable contents', async () => {
    const { key } = await addPhrase({
      ...phraseInput('例二', 'li4 er4', 'x'),
      example,
    })
    for (const [body, status] of [
      [{ key, sentence: '不是。', explanation }, 404],
      [{ key: 'none', sentence, explanation }, 404],
      [{ key, sentence, explanation: { translation: '' } }, 422],
    ] as const)
      expect((await save(alice, body)).status).toBe(status)
    expect((await load(key)).exampleExplanation).toBeNull()
  })

  test('cannot be set when an entry is added', async () => {
    await alice.request('POST', '/dictionary/phrases', {
      phrases: [
        {
          ...ai('例三', 'li4 san1', 'x'),
          example,
          exampleExplanation: { ...explanation, sentence },
        },
      ],
    })
    expect((await load('例三-li4san1')).exampleExplanation).toBeNull()
  })
})

describe('deleting a phrase', () => {
  test('removes it completely when nothing uses it', async () => {
    const { key } = await addPhrase(ai('甲甲', 'jia3 jia3', 'unusedword'))
    expect(PhraseMaintenance.deletePhrase(key)).toBe('removed')
    expect(await exists(key)).toBe(false)
    expect(await found('unusedword')).toEqual([])
    expect(PhraseMaintenance.deletePhrase(key)).toBeUndefined()
  })

  test('retires it while a flashcard uses it, and the card keeps working', async () => {
    const { id, key } = await addPhrase(ai('乙乙', 'yi3 yi3', 'cardword'))
    const card = await addCard(alice, id)
    expect(PhraseMaintenance.deletePhrase(key)).toBe('retired')

    expect(await found('cardword')).toEqual([])
    expect(await found('乙乙')).toEqual([])
    const library = await alice.request<{
      items: Flashcard[]
      total: number
      due: number
      excluded: number
    }>('GET', '/flashcards?phraseQuery=cardword')
    expect(library.body).toEqual({
      items: [card],
      total: 1,
      due: 1,
      excluded: 0,
    })
  })

  test('is refused for original entries', async () => {
    const { key } = await addPhrase(phraseInput('丙丙', 'bing3 bing3', 'x'))
    expect(() => PhraseMaintenance.deletePhrase(key)).toThrow('Original')
    expect(await exists(key)).toBe(true)
  })

  test('keeps a segment for longer phrases, and removes both once unused', async () => {
    const long = await addPhrase({
      ...ai('丁戊', 'ding1 wu4', 'longword'),
      segments: [
        { ...segmentInput('丁', 'ding1', 'partone', 0), source: 'LLM' },
        { ...segmentInput('戊', 'wu4', 'parttwo', 1), source: 'LLM' },
      ],
    })
    const segmentKey = PhrasesService.getKey('丁', 'ding1')
    expect(PhraseMaintenance.deletePhrase(segmentKey)).toBe('retired')
    const [phrase] = await PhrasesService.getPhrases([long.key])
    expect(phrase.segments.map((s) => s.charText)).toEqual(['丁', '戊'])

    expect(PhraseMaintenance.deletePhrase(long.key)).toBe('removed')
    expect(await exists(segmentKey)).toBe(false)
    expect(await exists(PhrasesService.getKey('戊', 'wu4'))).toBe(true)
  })
})

describe('a retired phrase', () => {
  async function retired(charText: string, pinyin: string, definition: string) {
    const phrase = await addPhrase(ai(charText, pinyin, definition))
    const card = await addCard(alice, phrase.id)
    expect(PhraseMaintenance.deletePhrase(phrase.key)).toBe('retired')
    return { ...phrase, card }
  }

  test('returns when its Hanzi and pinyin are added again', async () => {
    const { id } = await retired('己己', 'ji3 ji3', 'againword')
    const again = await addPhrase(ai('己己', 'ji3ji3', 'other'))
    expect(again.id).toBe(id)
    expect(await found('againword')).toEqual(['己己'])
  })

  test('returns when it is added to a library', async () => {
    const { id } = await retired('庚庚', 'geng1 geng1', 'libraryword')
    await addCard(bob, id)
    expect(await found('libraryword')).toEqual(['庚庚'])
  })

  test('stays retired when only added as part of a longer phrase', async () => {
    await retired('辛', 'xin1', 'partword')
    await addPhrase({
      ...ai('辛壬', 'xin1 ren2', 'whole'),
      segments: [segmentInput('辛', 'xin1', 'partword', 0)],
    })
    expect(await found('partword')).toEqual([])
  })

  test('is removed with its last flashcard, not before', async () => {
    const phrase = await addPhrase(ai('癸癸', 'gui3 gui3', 'lastword'))
    const cards = [
      await addCard(alice, phrase.id),
      await addCard(bob, phrase.id),
    ]
    PhraseMaintenance.deletePhrase(phrase.key)

    await alice.request('DELETE', `/flashcards/${cards[0].id}`)
    expect(await exists(phrase.key)).toBe(true)
    await bob.request('DELETE', `/flashcards/${cards[1].id}`)
    expect(await exists(phrase.key)).toBe(false)
  })

  test('is removed with the last user who had it', async () => {
    const phrase = await addPhrase(ai('子子', 'zi3 zi3', 'userword'))
    const leaving = await createUser()
    await addCard(leaving, phrase.id)
    PhraseMaintenance.deletePhrase(phrase.key)
    removeAccount(leaving.id)
    expect(await exists(phrase.key)).toBe(false)
  })
})

describe('correcting a phrase', () => {
  test('replaces and removes only the given fields', async () => {
    const { key } = await addPhrase({
      ...ai('丑丑', 'chou3 chou3', 'wrongword'),
      definitions: ['wrongword', 'rightword'],
      measureWord: '个',
      example: { charText: '丑。', pinyinText: 'chou3', translation: 'Bad.' },
    })
    expect(
      PhraseMaintenance.correctPhrase(key, {
        definitions: [' rightword ', 'rightword'],
        example: null,
      }),
    ).toBe(true)

    const [phrase] = await PhrasesService.getPhrases([key])
    expect(phrase.definitions).toEqual(['rightword'])
    expect(phrase.example).toBeUndefined()
    expect(phrase.measureWord).toBe('个')
    expect(await found('wrongword')).toEqual([])
  })

  test('needs a definition and an existing phrase', async () => {
    const { key } = await addPhrase(ai('寅寅', 'yin2 yin2', 'kept'))
    expect(() =>
      PhraseMaintenance.correctPhrase(key, { definitions: [' '] }),
    ).toThrow('definition')
    expect(PhraseMaintenance.correctPhrase('none', {})).toBe(false)
  })
})

describe('seeding with update', () => {
  const definitions = async (key: string) =>
    (await PhrasesService.getPhrases([key]))[0].definitions

  test('changes original entries, but not AI, custom or corrected ones', async () => {
    const original = await addPhrase(phraseInput('卯卯', 'mao3 mao3', 'old'))
    const corrected = await addPhrase(phraseInput('辰辰', 'chen2 chen2', 'old'))
    const aiEntry = await addPhrase(ai('巳巳', 'si4 si4', 'old'))
    const custom = await addPhrase({
      ...phraseInput('午午', 'wu3 wu3', 'old'),
      source: 'custom',
    })
    PhraseMaintenance.correctPhrase(corrected.key, { definitions: ['mine'] })

    await PhrasesService.addPhrases(
      [
        phraseInput('卯卯', 'mao3 mao3', 'new'),
        phraseInput('辰辰', 'chen2 chen2', 'new'),
        phraseInput('巳巳', 'si4 si4', 'new'),
        phraseInput('午午', 'wu3 wu3', 'new'),
      ],
      true,
    )
    expect(await definitions(original.key)).toEqual(['new'])
    expect(await definitions(corrected.key)).toEqual(['mine'])
    expect(await definitions(aiEntry.key)).toEqual(['old'])
    expect(await definitions(custom.key)).toEqual(['old'])
  })
})

test('seeding with update refreshes the rank of original entries, also corrected ones', async () => {
  const corrected = await addPhrase(phraseInput('戌戌', 'xu1 xu1', 'old'))
  const aiEntry = await addPhrase(ai('亥亥', 'hai4 hai4', 'old'))
  PhraseMaintenance.correctPhrase(corrected.key, { definitions: ['mine'] })
  await PhrasesService.addPhrases(
    [
      { ...phraseInput('戌戌', 'xu1 xu1', 'new'), rank: 7 },
      { ...phraseInput('亥亥', 'hai4 hai4', 'new'), rank: 8 },
    ],
    true,
  )
  const found = await PhrasesService.getPhrases([corrected.key, aiEntry.key])
  expect(
    Object.fromEntries(found.map((p) => [p.charText, [p.rank, p.definitions]])),
  ).toEqual({ 戌戌: [7, ['mine']], 亥亥: [999999, ['old']] })
})

test('clients cannot set or see the maintenance flags', async () => {
  const phrase = {
    ...ai('未未', 'wei4 wei4', 'flagword'),
    isRetired: true,
    isCorrected: true,
  }
  await alice.request('POST', '/dictionary/phrases', { phrases: [phrase] })
  const { body } = await alice.request<Phrase[]>(
    'GET',
    '/dictionary/search?q=flagword',
  )
  expect(body).toHaveLength(1)
  expect(body[0]).not.toHaveProperty('isRetired')
  expect(body[0]).not.toHaveProperty('isCorrected')
  expect(
    rawDb
      .query("SELECT is_corrected AS c FROM phrases WHERE char_text = '未未'")
      .get(),
  ).toEqual({ c: 0 })
})

describe('correcting an AI entry in the app', () => {
  const correct = (
    user: TestUser,
    key: string,
    from: object,
    changes: object,
  ) =>
    user.request<Phrase>('PUT', '/dictionary/phrases/correction', {
      key,
      from: { definitions: ['old'], example: null, measureWord: null, ...from },
      changes,
    })
  const load = async (key: string) =>
    (await PhrasesService.getPhrases([key]))[0]

  test('is possible for every user and seen by all, without touching Hanzi and pinyin', async () => {
    const { id, key } = await addPhrase(ai('改一', 'gai3 yi1', 'old'))
    await addCard(alice, id)
    const example = {
      charText: '改一下。',
      pinyinText: 'gǎi yí xià',
      translation: 'Change it.',
    }
    const { status, body } = await correct(
      bob,
      key,
      {},
      {
        definitions: ['correctedword'],
        example,
        measureWord: '次',
        charText: '别的',
        source: 'CC-CEDICT',
      },
    )
    expect(status).toBe(200)
    expect(body).toMatchObject({
      id,
      charText: '改一',
      source: 'LLM',
      definitions: ['correctedword'],
      example: { ...example, pinyinText: 'gai3yi2xia4' },
      measureWord: '次',
    })
    const library = await alice.request<{ items: Flashcard[] }>(
      'GET',
      '/flashcards?phraseQuery=correctedword',
    )
    expect(library.body.items[0].phrase.definitions).toEqual(['correctedword'])
    expect(await found('correctedword')).toEqual(['改一'])
  })

  test('is refused for original, custom and missing entries', async () => {
    const original = await addPhrase(phraseInput('改二', 'gai3 er4', 'old'))
    const custom = await addPhrase({
      ...phraseInput('改三', 'gai3 san1', 'old'),
      source: 'custom',
    })
    for (const { key } of [original, custom]) {
      const { status } = await correct(bob, key, {}, { definitions: ['x'] })
      expect(status).toBe(403)
      expect((await load(key)).definitions).toEqual(['old'])
    }
    const missing = await correct(bob, 'none', {}, { definitions: ['x'] })
    expect(missing.status).toBe(404)
  })

  test('of the same field by two people is a conflict, of others is not', async () => {
    const { key } = await addPhrase(ai('改四', 'gai3 si4', 'old'))
    expect((await correct(alice, key, {}, { definitions: ['a'] })).status).toBe(
      200,
    )
    expect((await correct(bob, key, {}, { measureWord: '个' })).status).toBe(
      200,
    )
    const late = await correct(bob, key, {}, { definitions: ['b'] })
    expect(late.status).toBe(409)
    expect(late.body).toMatchObject({ definitions: ['a'], measureWord: '个' })
    expect((await load(key)).definitions).toEqual(['a'])

    // sent again after a lost response
    expect((await correct(alice, key, {}, { definitions: ['a'] })).status).toBe(
      200,
    )
    const seen = await correct(
      bob,
      key,
      { definitions: ['a'] },
      { definitions: ['b'] },
    )
    expect(seen.body.definitions).toEqual(['b'])
  })

  test('refuses contents that are empty, incomplete or too long', async () => {
    const { key } = await addPhrase(ai('改五', 'gai3 wu3', 'old'))
    for (const changes of [
      { definitions: [] },
      { definitions: [' '] },
      { definitions: ['x'.repeat(10_000)] },
      { definitions: null },
      { measureWord: 'x'.repeat(1000) },
      { example: { charText: '好', pinyinText: '', translation: 'good' } },
    ]) {
      expect((await correct(bob, key, {}, changes)).status).toBe(422)
    }
    expect((await load(key)).definitions).toEqual(['old'])
  })
})
