// Runs the browser API clients against the real server app, in-process.
import { app, createUser, phraseInput, type TestUser } from '@/test/api'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import type { CardFilter } from '@/lib/flashcard/filter'
import { afterAll, beforeAll, beforeEach, expect, mock, test } from 'bun:test'

const toastError = mock((_options: { id?: string; description: string }) => {})
mock.module('@/components/Toaster.svelte', () => ({
  toaster: { error: toastError },
}))

const originalFetch = globalThis.fetch
let user: TestUser

const saved = new Map<string, string>()
const fakeStorage = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => saved.set(key, value),
}

/** Answers every request with this instead of asking the server. */
async function withFetch<T>(
  answer: (send: typeof fetch, ...args: Parameters<typeof fetch>) => unknown,
  run: () => Promise<T>,
): Promise<T> {
  const online = globalThis.fetch
  globalThis.fetch = (async (...args: Parameters<typeof fetch>) =>
    answer(online, ...args)) as typeof fetch
  try {
    return await run()
  } finally {
    globalThis.fetch = online
  }
}
const offline = () => {
  throw new TypeError('Load failed')
}

beforeAll(async () => {
  user = await createUser()
  const location = { origin: 'http://localhost' }
  Object.assign(globalThis, {
    window: { location },
    location,
    localStorage: fakeStorage,
    fetch: async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init)
      request.headers.set('cookie', user.cookie)
      return app.handle(request)
    },
  })
})

afterAll(() => {
  globalThis.fetch = originalFetch
  for (const name of ['window', 'location', 'localStorage']) {
    Reflect.deleteProperty(globalThis, name)
  }
})

beforeEach(() => {
  saved.clear()
  toastError.mockClear()
})

test('adding an AI result the server does not know creates phrase and card', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const aiPhrase: PhraseDto.Output.Get = {
    id: 0,
    key: '新词-xin1ci2',
    charText: '新词',
    pinyinText: 'xin1ci2',
    type: 'word',
    source: 'LLM',
    hsk: 999999,
    rank: 999999,
    definitions: ['new word'],
    measureWord: null,
    example: undefined,
    segments: [],
  }

  const card = await FlashcardsApi.createFlashcard(aiPhrase)
  expect(toastError).not.toHaveBeenCalled()
  expect(card?.phrase.charText).toBe('新词')
  expect(card?.phrase.source).toBe('LLM')

  const again = await FlashcardsApi.createFlashcard(aiPhrase)
  expect(again?.id).toBe(card!.id)
})

test('a phrase that was removed completely can be added again at once', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const { PhraseMaintenance } =
    await import('@/server/api/dictionary/phrases/phraseMaintenance')
  const phrase = {
    ...phraseInput('回词', 'hui2 ci2', 'returning word'),
    source: 'LLM',
    segments: [],
  } as unknown as PhraseDto.Output.Get

  const card = await FlashcardsApi.createFlashcard(phrase)
  PhraseMaintenance.deletePhrase(card!.phrase.key)
  await user.request('DELETE', `/flashcards/${card!.id}`)

  // once more, so that an id could have been cached
  const again = await FlashcardsApi.createFlashcard(phrase)
  expect(toastError).not.toHaveBeenCalled()
  expect(again?.phrase.charText).toBe('回词')
})

async function addCharacters(...characters: [char: string, pinyin: string][]) {
  const { CharactersService } =
    await import('@/server/api/dictionary/characters/characters.service')
  await CharactersService.addCharacters(
    characters.map(([char, pinyin]) => ({
      char,
      trad: char,
      pinyin,
      definitions: [pinyin],
    })),
  )
}

test('batch lookups match items by key and omit unknown keys', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  await addCharacters(['山', 'shan1'], ['水', 'shui3'])

  for (const source of ['server', 'cache']) {
    const found = await LocalDictionaryApi.getCharactersPinyin([
      '水',
      '没',
      '山',
    ])
    expect([source, ...found.map(({ char }) => char)]).toEqual([
      source,
      '水',
      '山',
    ])
  }
})

test('all readings of a character are returned', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  await addCharacters(['行', 'hang2'], ['行', 'xing2'])
  const readings = await LocalDictionaryApi.getCharactersPinyin(['行'])
  expect(readings.map((r) => r.pinyin).sort()).toEqual(['hang2', 'xing2'])
})

test('an error with details is shown as text', async () => {
  const { TagsApi } = await import('./tags')
  await TagsApi.create({ name: 'one' })
  const two = await TagsApi.create({ name: 'two' })
  await TagsApi.update(two!.id, { name: 'one' })
  expect(toastError.mock.calls[0]?.[0].description).toBe(
    'Error 409: Name one already exists',
  )
})

test('a review is saved once, and a failure can be told from a conflict', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const card = await FlashcardsApi.createFlashcard({
    ...phraseInput('复习', 'fu4 xi2', 'to review'),
    segments: [],
  } as unknown as PhraseDto.Output.Get)
  const ratings = [
    { direction: 'hanzi_to_meaning', rating: 'good', reps: 0 } as const,
  ]
  const { buildSession } = await import('@/lib/flashcard/review')
  const dueSkills = async () => {
    const { items, now } = (await FlashcardsApi.getScheduledFlashcards(0))!
    return buildSession(items, now)
      .items.filter((item) => item.flashcard.id === card!.id)
      .map((item) => item.skill)
  }

  expect(await dueSkills()).toEqual(['Read'])

  const online = globalThis.fetch
  globalThis.fetch = (async () => {
    throw new Error('offline')
  }) as unknown as typeof fetch
  expect(await FlashcardsApi.review(card!.id, ratings)).toMatchObject({
    status: 'waiting',
  })
  globalThis.fetch = online
  // the review screen says it, and only once
  expect(toastError).not.toHaveBeenCalled()

  expect(await FlashcardsApi.review(card!.id, ratings)).toMatchObject({
    status: 'saved',
    flashcard: { id: card!.id },
  })
  expect(await FlashcardsApi.review(card!.id, ratings)).toMatchObject({
    status: 'conflict',
  })
})

test('an answer can be undone once, and a word can be reset', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const card = await FlashcardsApi.createFlashcard({
    ...phraseInput('撤销', 'che4 xiao1', 'to undo'),
    segments: [],
  } as unknown as PhraseDto.Output.Get)
  const direction = 'hanzi_to_meaning' as const
  const rate = () =>
    FlashcardsApi.review(card!.id, [{ direction, rating: 'easy', reps: 0 }])
  const answers = [{ direction, reps: 1 }]

  await rate()
  expect(await FlashcardsApi.undoReview(card!.id, answers)).toBe('undone')
  expect(await FlashcardsApi.undoReview(card!.id, answers)).toBe('conflict')
  expect((await rate()).status).toBe('saved')

  const reset = await FlashcardsApi.reset(card!.id)
  expect(reset?.directions.every((d) => d.reps === 0)).toBe(true)
})

test('skills can be turned off for one card and for many', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const { skillsTurnedOn } = await import('@/lib/flashcard/skills')
  const card = await FlashcardsApi.createFlashcard({
    ...phraseInput('技能', 'ji4 neng2', 'skill'),
    segments: [],
  } as unknown as PhraseDto.Output.Get)
  const updated = await FlashcardsApi.setSkills(card!.id, ['Read'])
  expect(skillsTurnedOn(updated!.directions)).toEqual(['Read'])
  const only = { phraseQuery: '技能' }
  const ids = (await FlashcardsApi.getIds(only))!
  expect(ids).toEqual([card!.id])
  expect(await FlashcardsApi.setSkillsOfMany(ids, ['Listen'])).toBe(1)
  const page = await FlashcardsApi.getFlashcards(only)
  expect(skillsTurnedOn(page!.items[0]!.directions)).toEqual(['Listen'])
  expect(await FlashcardsApi.setSkillsOfMany(ids, [])).toBe(1)
  const excluded = await FlashcardsApi.getFlashcards({ turnedOff: 'all' })
  expect(excluded).toMatchObject({ total: 1, excluded: 1 })
})

test('a note has real dates, and a failure can be told from a conflict', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const card = (await FlashcardsApi.createFlashcard({
    ...phraseInput('瞅', 'chou3', 'to look at'),
    segments: [],
  } as never))!
  const failed = await withFetch(offline, () =>
    FlashcardsApi.saveNote(card.id, null, 'hand'),
  )
  expect(failed).toBeNull()
  const saved = await FlashcardsApi.saveNote(card.id, null, 'hand')
  expect(saved).toMatchObject({ isSaved: true, note: 'hand' })
  expect(saved!.updatedAt > card.updatedAt).toBe(true)
  expect(await FlashcardsApi.saveNote(card.id, null, 'eye')).toMatchObject({
    isSaved: false,
    note: 'hand',
  })
})

test('a session can go on after its card was removed on another device', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const { buildRatings, buildUndo } = await import('@/lib/flashcard/review')
  const card = await FlashcardsApi.createFlashcard({
    ...phraseInput('消失', 'xiao1 shi1', 'to vanish'),
    segments: [],
  } as unknown as PhraseDto.Output.Get)
  const rate = async () => {
    const { directions } = (await FlashcardsApi.getScheduledFlashcards(
      0,
    ))!.items.find(({ id }) => id === card!.id)!
    const read = directions.filter((d) => d.direction === 'hanzi_to_meaning')
    return buildRatings(read, { hanzi_to_meaning: 'again' })!
  }
  const ratings = await rate()
  const { flashcard } = await FlashcardsApi.review(card!.id, ratings)
  const answers = buildUndo(ratings, flashcard!)
  expect(await FlashcardsApi.undoReview(card!.id, answers)).toBe('undone')
  expect((await FlashcardsApi.review(card!.id, await rate())).status).toBe(
    'saved',
  )

  await FlashcardsApi.remove(card!.id)
  // `failed` would ask the word again and again
  expect((await FlashcardsApi.review(card!.id, ratings)).status).toBe(
    'conflict',
  )
  expect(await FlashcardsApi.undoReview(card!.id, answers)).toBe('conflict')
})

test('a flashcard can be removed, also when it is already gone', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const card = await FlashcardsApi.createFlashcard({
    ...phraseInput('删除', 'shan1 chu2', 'to remove'),
    segments: [],
  } as unknown as PhraseDto.Output.Get)

  const online = globalThis.fetch
  globalThis.fetch = (async () => {
    throw new Error('offline')
  }) as unknown as typeof fetch
  expect(await FlashcardsApi.remove(card!.id)).toBe(false)
  globalThis.fetch = online
  expect(toastError).toHaveBeenCalledTimes(1)

  expect(await FlashcardsApi.remove(card!.id)).toBe(true)
  expect(
    (await FlashcardsApi.getFlashcards({ phraseQuery: '删除' }))?.items,
  ).toEqual([])
  expect(await FlashcardsApi.remove(card!.id)).toBe(true)
  expect(toastError).toHaveBeenCalledTimes(1)
})

test('many words get a tag, are reset and removed, with their unsent answers', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const { TagsApi } = await import('./tags')
  const add = async (charText: string, pinyinText: string) =>
    (await FlashcardsApi.createFlashcard({
      ...phraseInput(charText, pinyinText, 'many'),
      segments: [],
    } as never))!.id
  const ids = [await add('众多', 'zhong4duo1'), await add('大量', 'da4liang4')]
  const tag = (await TagsApi.create({ name: 'bulk' }))!
  expect(await FlashcardsApi.setTagOfMany(ids, tag.id, true)).toHaveLength(2)
  expect(await FlashcardsApi.getSelection(ids)).toMatchObject({
    total: 2,
    tags: [{ id: tag.id, words: 2 }],
  })

  const answerOffline = (id: number) =>
    withFetch(offline, () =>
      FlashcardsApi.review(id, [
        { direction: 'hanzi_to_meaning', rating: 'good', reps: 0 },
      ]),
    )
  const waiting = () => JSON.stringify([...saved.values()])
  await answerOffline(ids[0]!)
  expect(waiting()).toContain('hanzi_to_meaning')
  expect(await FlashcardsApi.resetMany(ids)).toBe(2)
  expect(waiting()).not.toContain('hanzi_to_meaning')
  await answerOffline(ids[1]!)
  expect(
    await withFetch(offline, () => FlashcardsApi.removeMany(ids)),
  ).toBeNull()
  expect(waiting()).toContain('hanzi_to_meaning')
  expect(await FlashcardsApi.removeMany(ids)).toBe(2)
  expect(waiting()).not.toContain('hanzi_to_meaning')
  expect(await FlashcardsApi.getIds({ tagIds: [tag.id] })).toEqual([])
})

test('a filter arrives at the server as chosen', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const { TagsApi } = await import('./tags')
  const tags = ['one', 'two'].map((name) => TagsApi.create({ name }))
  const [one, two] = (await Promise.all(tags)).map((tag) => tag!.id)
  const card = await FlashcardsApi.createFlashcard(
    {
      ...phraseInput('筛选', 'shai1 xuan3', 'to filter'),
      segments: [],
    } as unknown as PhraseDto.Output.Get,
    ['one'],
  )
  const total = async (filter: CardFilter) =>
    (await FlashcardsApi.getFlashcards(filter))?.total
  const tagIds = [one!, two!]
  expect(await total({ tagIds: [one!] })).toBe(1)
  expect(await total({ tagIds, levels: [0, 1], skill: 'Read' })).toBe(1)
  expect(await total({ tagIds, allTags: true })).toBe(0)
  expect(await total({ tagIds, ai: false, untagged: undefined })).toBe(1)

  const flashcardIds = [card!.id]
  await TagsApi.assignToCards([{ name: 'three', flashcardIds }])
  const words = await FlashcardsApi.getForTagging({ tagIds })
  expect(words).toMatchObject([{ charText: '筛选', meaning: 'to filter' }])
  expect(words![0]!.tagIds).toHaveLength(2)
  await FlashcardsApi.remove(card!.id)
})

test('settings are saved, and test tools are off by default', async () => {
  const { SettingsApi } = await import('./settings')
  const { DebugApi } = await import('./debug')
  expect((await SettingsApi.get())?.sessionMinutes).toBe(5)
  await SettingsApi.update({ sessionMinutes: 10 })
  expect((await SettingsApi.get())?.sessionMinutes).toBe(10)
  expect(await DebugApi.status()).toEqual({ schedule: null, canRestore: false })
  expect(toastError).not.toHaveBeenCalled()
})

test('progress has real dates and fails without a message', async () => {
  const { StatisticsApi } = await import('./statistics')
  const progress = await StatisticsApi.getProgress()
  expect(progress!.milestones.length).toBeGreaterThan(0)

  const { cookie } = user
  user.cookie = ''
  expect(await StatisticsApi.getProgress()).toBeNull()
  user.cookie = cookie
  expect(toastError).not.toHaveBeenCalled()
})

test('the days of the statistics stay texts', async () => {
  const { StatisticsApi } = await import('./statistics')
  const statistics = await StatisticsApi.get()
  const days = [
    ...statistics!.days,
    ...statistics!.growth,
    ...statistics!.forecast.days,
  ].map(({ day }) => day)
  expect(days.length).toBeGreaterThan(50)
  for (const day of days) expect(day).toMatch(/^\d{4}-\d\d-\d\d$/)
  expect(statistics!.days.at(-1)!.day).toBe(statistics!.forecast.days[0]!.day)
})

test('a repeated search is not sent again until the library changes', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  const { FlashcardsApi } = await import('./flashcards')
  await LocalDictionaryApi.addPhrases([phraseInput('驴', 'lv2', 'donkey')])

  const first = await LocalDictionaryApi.search('donkey')
  expect(await LocalDictionaryApi.search('donkey')).toBe(first)
  expect(first![0].hasFlashcards).toBe(false)

  const card = await FlashcardsApi.createFlashcard(first![0])
  expect((await LocalDictionaryApi.search('donkey'))![0].hasFlashcards).toBe(
    true,
  )
  await FlashcardsApi.remove(card!.id)
  expect((await LocalDictionaryApi.search('donkey'))![0].hasFlashcards).toBe(
    false,
  )
})

async function newWord(charText: string, pinyinText: string) {
  const { FlashcardsApi } = await import('./flashcards')
  const card = await FlashcardsApi.createFlashcard({
    ...phraseInput(charText, pinyinText, 'word'),
    segments: [],
  } as unknown as PhraseDto.Output.Get)
  const load = async () =>
    (await FlashcardsApi.getFlashcards({ phraseQuery: charText }))!.items[0]!
  const read = (card: Awaited<ReturnType<typeof load>>) =>
    card.directions.find((d) => d.direction === 'hanzi_to_meaning')!
  const { reps, lastReview } = read(card!)
  const ratings = [
    {
      direction: 'hanzi_to_meaning',
      rating: 'good',
      reps,
      lastReview,
    } as const,
  ]
  return {
    FlashcardsApi,
    id: card!.id,
    ratings,
    read: async () => read(await load()),
  }
}

test.each([
  [
    'breaks off',
    () =>
      new Response('{"items": [', {
        headers: { 'content-type': 'application/json' },
      }),
  ],
  [
    'is the page of a public Wi-Fi',
    () =>
      new Response('<html>Welcome', {
        headers: { 'content-type': 'text/html' },
      }),
  ],
  ['never comes', offline],
])('an answer that %s counts as no connection', async (_, answer) => {
  const { FlashcardsApi } = await import('./flashcards')
  const { TagsApi } = await import('./tags')
  await withFetch(answer, async () => {
    expect(await FlashcardsApi.getFlashcards()).toBeNull()
    expect(await FlashcardsApi.undoReview(1, [])).toBe('failed')
    expect(await TagsApi.load()).toBeNull()
  })
  expect(toastError).toHaveBeenCalledTimes(3)
  expect(toastError.mock.lastCall![0].id).toBe('offline')
})

test('an expired login says so', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const { cookie } = user
  user.cookie = ''
  expect(await FlashcardsApi.getFlashcards()).toBeNull()
  user.cookie = cookie
  expect(toastError.mock.lastCall![0].id).toBe('signed-out')
})

test('a tag named like a date stays a text', async () => {
  const { TagsApi } = await import('./tags')
  const tag = await TagsApi.create({ name: '24/12/2026' })
  expect(tag!.name).toBe('24/12/2026')
  await TagsApi.remove(tag!.id)
})

test('an answer that could not be saved is sent later, as of when it was given', async () => {
  const { FlashcardsApi, id, ratings, read } = await newWord(
    '补交',
    'bu3 jiao1',
  )
  await withFetch(offline, async () => {
    expect((await FlashcardsApi.review(id, ratings)).status).toBe('waiting')
    await FlashcardsApi.sendUnsent()
  })
  expect((await read()).reps).toBe(0)

  // the app is opened again two hours later
  const [key, text] = [...saved][0]!
  const [answer] = JSON.parse(text)
  saved.set(key, JSON.stringify([{ ...answer, at: answer.at - 7_200_000 }]))
  await FlashcardsApi.sendUnsent()
  const { reps, lastReview } = await read()
  expect(reps).toBe(1)
  const age = Date.now() - lastReview!.getTime()
  expect(Math.round(age / 60_000)).toBe(120)

  await FlashcardsApi.sendUnsent()
  expect((await read()).reps).toBe(1)
})

/** The server gets the request, but its answer never arrives. */
const lost = async (send: typeof fetch, ...args: Parameters<typeof fetch>) => {
  await send(...args)
  return offline()
}

test('an answer whose confirmation got lost is not counted twice', async () => {
  const { FlashcardsApi, id, ratings, read } = await newWord(
    '重复',
    'chong2 fu4',
  )
  await withFetch(lost, async () => {
    expect((await FlashcardsApi.review(id, ratings)).status).toBe('waiting')
  })
  expect((await read()).reps).toBe(1)
  await FlashcardsApi.sendUnsent()
  expect((await read()).reps).toBe(1)
  expect(JSON.parse([...saved.values()][0]!)).toEqual([])
})

test.each(['undo', 'reset'])(
  'an answer whose confirmation got lost does not come back after %s on another device',
  async (action) => {
    const { FlashcardsApi, id, ratings, read } = await newWord(
      '反悔',
      'fan3 hui3',
    )
    await withFetch(lost, () => FlashcardsApi.review(id, ratings))
    const { reps, lastReview } = await read()
    expect(reps).toBe(1)
    await Bun.sleep(5) // nobody is faster

    // not through this device, which forgets its own answers after a reset
    const { status } =
      action === 'undo'
        ? await user.request('POST', `/flashcards/${id}/reviews/undo`, {
            answers: [{ direction: 'hanzi_to_meaning', reps, lastReview }],
          })
        : await user.request('POST', `/flashcards/${id}/reset`)
    expect(status).toBe(200)
    await FlashcardsApi.sendUnsent()
    expect((await read()).reps).toBe(0)

    expect((await FlashcardsApi.review(id, ratings)).status).toBe('saved')
    await FlashcardsApi.reset(id)
    await FlashcardsApi.remove(id)
  },
)

test('unsent answers wait until their user signs in again', async () => {
  const { FlashcardsApi, id, ratings, read } = await newWord(
    '换人',
    'huan4 ren2',
  )
  await withFetch(offline, () => FlashcardsApi.review(id, ratings))
  const { cookie } = user
  user.cookie = (await createUser()).cookie
  await FlashcardsApi.sendUnsent()
  user.cookie = cookie
  await FlashcardsApi.sendUnsent()
  expect((await read()).reps).toBe(1)
})

test('answers given while signed out are sent after signing in', async () => {
  const { FlashcardsApi, id, ratings, read } = await newWord(
    '登录',
    'deng1 lu4',
  )
  const { cookie } = user
  user.cookie = ''
  expect((await FlashcardsApi.review(id, ratings)).status).toBe('failed')
  await FlashcardsApi.sendUnsent()
  user.cookie = cookie
  await FlashcardsApi.sendUnsent()
  expect((await read()).reps).toBe(1)
})

test('answers are kept at once, also while the one before is still being sent', async () => {
  const first = await newWord('先', 'xian1')
  const second = await newWord('后', 'hou4')
  const { FlashcardsApi } = first
  const connection = Promise.withResolvers<void>()
  await withFetch(
    async (send, ...args) => {
      await connection.promise
      return send(...args)
    },
    async () => {
      const reviews = [
        FlashcardsApi.review(first.id, first.ratings),
        FlashcardsApi.review(second.id, second.ratings),
      ]
      expect(JSON.parse([...saved.values()][0]!)).toHaveLength(2)
      connection.resolve()
      for (const { status } of await Promise.all(reviews))
        expect(status).toBe('saved')
    },
  )
})

test('an answer that the server cannot save does not hold up the others', async () => {
  const bad = await newWord('坏', 'huai4')
  const good = await newWord('好的', 'hao3 de5')
  const { FlashcardsApi } = bad
  await withFetch(offline, async () => {
    await FlashcardsApi.review(bad.id, bad.ratings)
    await FlashcardsApi.review(good.id, good.ratings)
  })
  await withFetch(
    (send, input, init) =>
      String(input).includes(`/flashcards/${bad.id}/`)
        ? new Response('broken', { status: 500 })
        : send(input, init),
    () => FlashcardsApi.sendUnsent(),
  )
  expect((await good.read()).reps).toBe(1)
  // for the next time
  await FlashcardsApi.sendUnsent()
  expect((await bad.read()).reps).toBe(1)
})

test('without a connection, only one unsent answer is tried', async () => {
  const words = [await newWord('甲', 'jia3'), await newWord('乙', 'yi3')]
  const { FlashcardsApi } = words[0]!
  await withFetch(offline, async () => {
    for (const { id, ratings } of words) await FlashcardsApi.review(id, ratings)
  })
  const send = mock(offline)
  await withFetch(send, () => FlashcardsApi.sendUnsent())
  expect(send).toHaveBeenCalledTimes(1)
})

test('the same question answered again replaces the unsent answer', async () => {
  const { FlashcardsApi, id, ratings } = await newWord('更改', 'geng1 gai3')
  await withFetch(offline, () => FlashcardsApi.review(id, ratings))
  const again = [{ ...ratings[0]!, rating: 'again' as const }]
  const { flashcard } = await FlashcardsApi.review(id, again)
  expect(
    flashcard!.directions.find((d) => d.direction === 'hanzi_to_meaning'),
  ).toMatchObject({ reps: 1, state: 'learning' })
  expect(JSON.parse([...saved.values()][0]!)).toEqual([])
})

test('a session goes on without a connection, and all its answers arrive', async () => {
  const forgotten = await newWord('地铁站', 'di4 tie3 zhan4')
  const taken = await newWord('山洞', 'shan1 dong4')
  const { FlashcardsApi, id, ratings } = forgotten
  const { advance } = await import('@/lib/flashcard/offline-cards')
  const { prepareOffline } = await import('@/lib/flashcard/prepare-offline')
  const { offlineCards } = await import('@/stores/offline-cards')
  offlineCards.clear()
  expect(await withFetch(offline, () => FlashcardsApi.getDue(0))).toBeNull()
  await prepareOffline()
  expect(offlineCards.get()!.introductions.map((word) => word.id)).toContain(id)

  const directionOf = (card: { directions: { direction: string }[] }) =>
    card.directions.find((d) => d.direction === 'hanzi_to_meaning')
  await withFetch(offline, async () => {
    const due = (await FlashcardsApi.getDue(0))!
    expect(due.isOffline).toBe(true)
    const card = due.items.find((item) => item.id === id)!
    const again = [{ ...ratings[0]!, rating: 'again' as const }]
    expect(await FlashcardsApi.review(id, again)).toEqual({
      status: 'waiting',
      flashcard: null,
    })
    // asked again in the same session
    const { reps } = advance(card, again, due.now).directions[0]!
    expect(reps).toBe(1)
    await FlashcardsApi.review(id, [
      { direction: 'hanzi_to_meaning', rating: 'good', reps },
    ])
    // the next session on the train knows both
    const later = (await FlashcardsApi.getDue(0))!
    expect(
      directionOf(later.items.find((item) => item.id === id)!),
    ).toMatchObject({ reps: 2 })

    // an answer can be taken back as long as it is only here
    const other = due.items.find((item) => item.id === taken.id)!
    await FlashcardsApi.review(taken.id, taken.ratings)
    expect(FlashcardsApi.takeBackWaiting(other, taken.ratings)).toBe(true)
    expect(FlashcardsApi.takeBackWaiting(other, taken.ratings)).toBe(false)
  })

  await FlashcardsApi.sendUnsent()
  expect((await forgotten.read()).reps).toBe(2)
  expect((await taken.read()).reps).toBe(0)
  expect(
    offlineCards.get()!.items.find((item) => item.id === id),
  ).toMatchObject({
    directions: expect.arrayContaining([
      expect.objectContaining({ reps: 2, lastReview: expect.any(Date) }),
    ]),
  })
  offlineCards.clear()
})

test('an answer waits for the one before it to the same word', async () => {
  const { FlashcardsApi, id, ratings, read } = await newWord('等', 'deng3')
  const again = [{ ...ratings[0]!, rating: 'again' as const }]
  await withFetch(offline, () => FlashcardsApi.review(id, again))
  const next = {
    direction: 'hanzi_to_meaning',
    rating: 'good',
    reps: 1,
  } as const
  expect((await FlashcardsApi.review(id, [next])).status).toBe('saved')
  expect((await read()).reps).toBe(2)
})

test('a reset also drops an answer that was not sent yet', async () => {
  const { FlashcardsApi, id, ratings, read } = await newWord(
    '清空',
    'qing1 kong1',
  )
  await withFetch(offline, () => FlashcardsApi.review(id, ratings))
  await FlashcardsApi.reset(id)
  await FlashcardsApi.sendUnsent()
  expect((await read()).reps).toBe(0)
})

test('a correction returns the entry, also when somebody else was faster', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  const { contentOf } = await import('@/lib/dictionary/entry-content')
  await LocalDictionaryApi.addPhrases([
    phraseInput('纠正', 'jiu1zheng4', 'old'),
  ])
  const [before] = (await LocalDictionaryApi.search('纠正'))!
  const correct = (definition: string) =>
    LocalDictionaryApi.correctPhrase(before.key, contentOf(before), {
      definitions: [definition],
    })

  expect(await correct('first')).toMatchObject({
    status: 'saved',
    phrase: { definitions: ['first'] },
  })
  const [after] = (await LocalDictionaryApi.search('纠正'))!
  expect(after.definitions).toEqual(['first'])
  expect(await correct('second')).toMatchObject({
    status: 'conflict',
    phrase: { definitions: ['first'] },
  })
  expect(toastError).not.toHaveBeenCalled()
  expect(await withFetch(offline, () => correct('x'))).toEqual({
    status: 'failed',
  })
  expect(toastError).toHaveBeenCalledTimes(1)
})

test('a word named by AI is found by its reading, or else by its Hanzi', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  await user.request('POST', '/dictionary/phrases', {
    phrases: [
      phraseInput('寻', 'xun2', 'to seek'),
      phraseInput('寻', 'xin2', 'to beg'),
      phraseInput('寻找', 'xun2 zhao3', 'to look for'),
    ],
  })
  const find = async (charText: string, pinyinText: string) =>
    (await LocalDictionaryApi.findWord({ charText, pinyinText }))?.key
  expect(await find('寻', 'xin2')).toBe('寻-xin2')
  expect(await find('寻找', 'xun2zhao5')).toBe('寻找-xun2zhao3')
  expect(await find('寻寻', 'xun2xun2')).toBeUndefined()
})

test('what AI says about an example is saved while the example is the same', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  const sentence = '蜗牛很慢。'
  await LocalDictionaryApi.addPhrases([
    {
      ...phraseInput('蜗牛', 'wo1niu2', 'snail'),
      example: { charText: sentence, pinyinText: 'x', translation: 'x' },
    },
  ])
  // AI names words without pinyin
  const find = () =>
    LocalDictionaryApi.findWord({ charText: '蜗牛', pinyinText: '' })
  const { key } = (await find())!
  const save = (of: string) =>
    LocalDictionaryApi.saveExampleExplanation(key, of, { translation: 'Slow.' })
  expect(await save('别的。')).toBe('missing')
  expect(await save(sentence)).toBe('saved')
  expect((await find())?.exampleExplanation).toEqual({
    sentence,
    translation: 'Slow.',
  })
})

test('what AI just said about a character is not hidden by the cache', async () => {
  const { CharactersService } =
    await import('@/server/api/dictionary/characters/characters.service')
  const { LocalDictionaryApi } = await import('./dictionary')
  await CharactersService.addCharacters([
    { char: '休', trad: '休', pinyin: 'xiu1', definitions: ['to rest'] },
  ])
  const read = async () => (await LocalDictionaryApi.getCharacters(['休']))?.[0]
  expect(await read()).toMatchObject({ memoryAid: null, wordFamily: null })
  const character = { key: '休-xiu1', char: '休' }
  expect(await LocalDictionaryApi.saveMemoryAid(character, 'aid')).toBe(true)
  expect(await read()).toMatchObject({ memoryAid: 'aid' })
  const wordFamily = {
    meaning: 'to rest',
    words: ['休息', '退休'].map((charText) => ({
      charText,
      pinyinText: 'xiu1',
      literal: 'x',
    })),
  }
  expect(await LocalDictionaryApi.saveWordFamily(character, wordFamily)).toBe(
    true,
  )
  expect(await read()).toMatchObject({ memoryAid: 'aid', wordFamily })
})

test('a failed request for characters is not the same as no details', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  const read = () => LocalDictionaryApi.getCharacters(['龘'])
  expect(await withFetch(offline, read)).toBeNull()
  expect(await read()).toEqual([])
})

test('texts of the reader can be saved, found, kept and deleted', async () => {
  const { ReaderApi } = await import('./reader')
  const id = await ReaderApi.addText({
    content: '骆驼在沙漠里。',
    title: '骆驼',
    origin: 'ai',
    isDaily: true,
  })
  if (typeof id !== 'number') throw new Error(id)
  expect(await ReaderApi.searchTexts('沙漠')).toMatchObject([{ id }])
  expect(await ReaderApi.keepText(id)).toBe('kept')
  expect(await ReaderApi.setFinished(id, true)).toBe(true)
  expect(await ReaderApi.getText(id)).toEqual({
    title: '骆驼',
    content: '骆驼在沙漠里。',
    origin: 'ai',
    isFinished: true,
  })
  const sentence = '骆驼在沙漠里。'
  const explanation = { translation: 'The camel is in the desert.' }
  const explanations = [{ sentence, explanation }]
  const help = { words: [{ word: '沙漠', isKey: true }] }
  expect(await ReaderApi.addHelp(id, { help, explanations })).toBe(true)
  expect(await ReaderApi.getHelp(id)).toEqual({ help, explanations })
  expect(await ReaderApi.deleteExplanation(id, sentence)).toBe(true)
  expect(await ReaderApi.getHelp(id)).toEqual({ help, explanations: [] })
  const [text] = (await ReaderApi.getTexts())!
  expect(text).toMatchObject({ id, isDaily: false })
  expect(text!.updatedAt).toBeInstanceOf(Date)
  expect(await ReaderApi.removeTexts([id])).toBe(true)
  // nothing to do for a text that is gone
  expect(await ReaderApi.addHelp(id, { help, explanations })).toBe(true)
  expect(toastError).not.toHaveBeenCalled()
  expect(await ReaderApi.keepText(id)).toBe('failed')
  expect(toastError).toHaveBeenCalledTimes(1)
})

test('words for a text come from the server', async () => {
  const { ReaderApi } = await import('./reader')
  expect(
    await ReaderApi.getMaterial({
      learning: 3,
      source: 'tags',
      tagIds: [],
      withNewWords: true,
      isDaily: false,
    }),
  ).toMatchObject({ hasRoom: true, learning: [] })
})

test('a backup is loaded in parts, and again after a lost connection', async () => {
  const { FlashcardsApi } = await import('./flashcards')
  const { readBackup, toParts } = await import('../transfer/backup')
  const file = Bun.file('src/lib/transfer/samples/version-4.zip')
  const backup = await readBackup(await file.bytes())
  if (typeof backup === 'string') throw new Error(backup)
  const parts = toParts(backup.lists, 1000)
  expect(parts.length).toBeGreaterThan(2)

  let requests = 0
  const interrupted = await withFetch(
    (send, ...args) => (++requests > 2 ? offline() : send(...args)),
    () => FlashcardsApi.loadBackup(parts),
  )
  expect(interrupted.isComplete).toBe(false)
  expect(toastError).toHaveBeenCalledTimes(1)

  const shares: number[] = []
  const rest = await FlashcardsApi.loadBackup(parts, (s) => shares.push(s))
  expect(rest).toMatchObject({ isComplete: true, noRoom: 0 })
  expect(shares.at(-1)).toBe(1)
  expect(interrupted.added + rest.added).toBe(2)
  expect(await FlashcardsApi.loadBackup(parts)).toMatchObject({
    added: 0,
    updated: 0,
    texts: 0,
    isComplete: true,
  })
})

test('word lists are kept, changed and read', async () => {
  const { WordListsApi } = await import('./word-lists')
  const id = (await WordListsApi.create({
    name: 'Textbook',
    words: [
      { charText: '银行', pinyinText: 'yin2hang2' },
      { charText: '行', section: 'Lesson 1' },
    ],
  }))!
  const lists = (await WordListsApi.load())!.filter(
    (list) => list.id === id || list.parentId === id,
  )
  expect(lists.map(({ name, words }) => [name, words])).toEqual([
    ['Textbook', 1],
    ['Lesson 1', 1],
  ])

  const words = await WordListsApi.getWords(id)
  if (!words || words === 'gone') throw new Error('no words')
  const open = words.find(({ charText }) => charText === '行')!
  const entry = { charText: '行', pinyinText: 'xing2' }
  expect(await WordListsApi.setReading(id, open.id, entry)).toBe(true)
  expect(await WordListsApi.getMemberships(entry)).toEqual([
    { listId: open.listId, wordId: open.id },
  ])
  expect(await WordListsApi.addWords(id, [{ charText: '猫' }])).toBe(true)
  expect(await WordListsApi.removeWords(id, [open.id])).toBe(true)
  expect(await WordListsApi.getMemberships(entry)).toEqual([])
  expect(await WordListsApi.change(id, { name: 'Book' })).toBe(true)
  expect(toastError).not.toHaveBeenCalled()

  // a taken name is an error that the user sees, a list that is gone is none
  expect(await WordListsApi.create({ name: 'Book' })).toBeNull()
  expect(toastError).toHaveBeenCalledTimes(1)
  expect(await WordListsApi.remove(id)).toBe(true)
  expect(await WordListsApi.remove(id)).toBe(true)
  expect(await WordListsApi.getWords(id)).toBe('gone')
  expect(toastError).toHaveBeenCalledTimes(1)
})

test('sentences for grammar are kept and removed', async () => {
  const { GrammarApi } = await import('./grammar')
  const sentence = {
    point: 'ba',
    marked: '把|ba3|把 门|men2|object 关|guan1|verb 上|shang4|result',
    en: 'Close the door.',
  }
  const [added] = (await GrammarApi.addSentences([sentence]))!
  expect(await GrammarApi.sentences()).toEqual([added!])
  expect(await GrammarApi.addSentences([sentence])).toEqual([])
  expect(await GrammarApi.removeSentence(added!.id)).toBe(true)
  expect(await GrammarApi.removeSentence(added!.id)).toBe(true)
  expect(await GrammarApi.sentences()).toEqual([])
})

test('a search says what it searched instead of a typing error', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  const { findInDictionary } = await import('@/lib/search/dictionary-search')
  await LocalDictionaryApi.addPhrases([
    phraseInput('食肆', 'shi2si4', 'restaurant'),
  ])
  LocalDictionaryApi.forgetSearches()
  const found = await findInDictionary('restaraunt')
  expect(found?.results.map(({ charText }) => charText)).toEqual(['食肆'])
  expect(found?.searchedFor).toBe('restaurant')
})

test('a sentence is searched by its words, but whatever is an entry stays whole', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  const { FlashcardsApi } = await import('./flashcards')
  const { findInDictionary, findWords } =
    await import('@/lib/search/dictionary-search')
  await LocalDictionaryApi.addPhrases([
    phraseInput('做事', 'zuo4shi4', 'to work'),
    phraseInput('他', 'ta1', 'he'),
    phraseInput('马', 'ma3', 'horse'),
    phraseInput('虎', 'hu3', 'tiger'),
    phraseInput('马马虎虎', 'ma3ma3hu1hu1', 'careless'),
    phraseInput('只要功夫深，铁杵磨成针', 'zhi3yao4', 'persevere'),
    phraseInput('塞翁失马焉知非福', 'sai4weng1', 'a blessing in disguise'),
  ])
  LocalDictionaryApi.forgetSearches()
  const texts = async (query: string) => {
    const found = await findInDictionary(query)
    const of = (list: { charText: string }[]) => list.map((w) => w.charText)
    return [of(found!.results), of(found!.words)]
  }

  const sentence = '他做事马马虎虎，他！'
  expect(await texts(sentence)).toEqual([[], ['他', '做事', '马马虎虎']])
  // with an entry of its own, also with a full stop
  for (const idiom of ['马马虎虎', '马马虎虎。', '“马马虎虎”'])
    expect(await texts(idiom)).toEqual([['马马虎虎'], []])
  expect(await texts('只要功夫深，铁杵磨成针。')).toEqual([
    ['只要功夫深，铁杵磨成针'],
    [],
  ])
  expect(await texts('塞翁失马，焉知非福。')).toEqual([
    ['塞翁失马焉知非福'],
    [],
  ])
  // typed only in part: the idiom first
  expect(await texts('马虎')).toEqual([['马马虎虎'], ['马', '虎']])
  expect(await texts('horse')).toEqual([['马'], []])

  // together with AI
  expect((await findWords(sentence)).length).toBe(3)
  expect(await findWords('马马虎虎')).toEqual([])
  expect(await findWords('horse')).toEqual([])

  const [he] = (await findInDictionary(sentence))!.words
  await FlashcardsApi.createFlashcard(he!)
  expect((await findInDictionary(sentence))!.words[0]!.hasFlashcards).toBe(true)

  await withFetch(offline, async () => {
    LocalDictionaryApi.forgetSearches()
    expect(await findInDictionary(sentence)).toBeNull()
  })
})

test('a word that only AI knows can be saved as it was suggested', async () => {
  const { LocalDictionaryApi } = await import('./dictionary')
  const { FlashcardsApi } = await import('./flashcards')
  const { ReaderApi } = await import('./reader')
  const { WordListsApi } = await import('./word-lists')
  const { withEntriesByAi } = await import('@/lib/word-lists/suggested-words')
  const word = { charText: '鸳鸯锅', pinyinText: 'yuan1yang1guo1' }
  const [entry] = withEntriesByAi(
    [{ ...word, meaning: 'split pot' }],
    () => [],
  )(word.charText)
  const saved = await LocalDictionaryApi.addPhrases([
    { ...entry!, definitions: entry!.definitions ?? [], segments: [] },
  ])
  expect(saved.map(({ key }) => key)).toEqual([entry!.key])
  const find = async () =>
    (await ReaderApi.findListed([word.charText]))!.words[0]!

  await WordListsApi.create({ name: 'Hotpot', words: [word] })
  expect(await find()).toMatchObject({
    key: entry!.key,
    source: 'LLM',
    definitions: ['split pot'],
    hasFlashcards: false,
  })
  expect(await FlashcardsApi.createMany([saved[0]!.id])).toBe(1)
  expect((await find()).hasFlashcards).toBe(true)
})

test('a round for walking gets its words, but not those of the round before first', async () => {
  const { WalkingApi } = await import('./walking')
  const kind = 'mixed' as const
  expect(await WalkingApi.round({ kind, last: [1, 2] })).toBeArray()
  // a single one is easily read as a number instead of a list
  expect(await WalkingApi.round({ kind, last: [1] })).toBeArray()
  expect(await WalkingApi.round({ kind, last: [] })).toBeArray()
  expect(await withFetch(offline, () => WalkingApi.round({ kind }))).toBe(null)
  expect(await WalkingApi.text(1)).toBe(null)
  expect(await WalkingApi.unprepared()).toBeArray()
})
