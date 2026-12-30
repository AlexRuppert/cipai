import { rawDb } from '@/server/db/connection'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { beforeAll, expect, test } from 'bun:test'
import type { MixedPracticeDto, MixedPracticeInput } from './flashcards.schema'

interface Card {
  text: string
  pinyin?: string
  lapses?: number
  stability?: number
  dueInDays?: number
  isNew?: boolean
  isExcluded?: boolean
  meaning?: string
}

let alice: TestUser
let bob: TestUser

async function addCards(user: TestUser, cards: Card[]) {
  for (const card of cards) {
    const { body } = await user.request<{ id: number }[]>(
      'POST',
      '/dictionary/phrases',
      {
        phrases: [
          phraseInput(
            card.text,
            card.pinyin ?? 'ce4 shi4',
            card.meaning ?? `m ${card.text}`,
          ),
        ],
      },
    )
    const { id } = (
      await user.request<{ id: number }>('POST', '/flashcards', {
        phraseId: body[0]!.id,
      })
    ).body
    if (card.isNew) continue
    rawDb.run(
      `UPDATE flashcard_directions SET reps = 5, state = 'reviewing', stability = ?,
         lapses = ?, due = ?, is_active = ? WHERE flashcard_id = ?`,
      [
        card.stability ?? 4,
        card.lapses ?? 0,
        new Date(Date.now() + (card.dueInDays ?? 5) * 86_400_000).toISOString(),
        card.isExcluded ? 0 : 1,
        id,
      ],
    )
  }
}

async function choose(
  user: TestUser,
  wishes: Partial<MixedPracticeInput> = {},
) {
  const { status, body } = await user.request<MixedPracticeDto>(
    'POST',
    '/flashcards/mixed-practice',
    { source: 'suggested', tagIds: [], ...wishes },
  )
  expect(status).toBe(200)
  return { ...body, texts: body.words.map(({ word }) => word) }
}

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
  await addCards(alice, [
    { text: '蜻蜓', pinyin: 'qing1 ting2' },
    // no other test adds this word, whose meaning is checked
    { text: '螳螂', pinyin: 'tang2 lang2' },
    { text: '蟋蟀', pinyin: 'xi1 shuai4', stability: 40 },
    { text: '蚯蚓', pinyin: 'qiu1 yin3', dueInDays: -1 },
    { text: '蝌蚪', pinyin: 'ke1 dou3', isNew: true },
    { text: '蜈蚣', pinyin: 'wu2 gong1', isExcluded: true },
  ])
})

test('takes words that were reviewed, are not due and not excluded', async () => {
  const { texts, words, knownWords, known, similar } = await choose(alice)
  expect(texts.toSorted()).toEqual(['蜻蜓', '螳螂', '蟋蟀'].toSorted())
  expect(words).toContainEqual({
    word: '螳螂',
    pinyin: 'tang2lang2',
    meaning: 'm 螳螂',
  })
  expect([knownWords, known]).toEqual([1, ['蟋蟀']])
  expect(similar).toBeUndefined()
})

test('takes only the words of the user', async () => {
  expect(await choose(bob)).toMatchObject({
    knownWords: 0,
    known: [],
    words: [],
  })
})

test('prefers often forgotten words, then the least known', async () => {
  const user = await createUser()
  const digits = [...'甲乙丙丁戊己庚辛壬癸']
  await addCards(user, [
    ...digits.map((char) => ({
      text: `${char}虫鸟`,
      pinyin: 'yi1 chong2 niao3',
      stability: 200,
    })),
    { text: '蜗牛', pinyin: 'wo1 niu2', lapses: 3, stability: 20 },
    { text: '蜘蛛', pinyin: 'zhi1 zhu1', stability: 2 },
    { text: '鹦鹉', pinyin: 'ying1 wu3', stability: 300 },
  ])
  const seen = new Set<string>()
  for (let round = 0; round < 25; round++)
    for (const text of (await choose(user)).texts) seen.add(text)
  // 13 words, of which the best known is never among the first twelve
  expect(seen).toContain('蜗牛')
  expect(seen).toContain('蜘蛛')
  expect(seen).not.toContain('鹦鹉')
})

test('starts with a word that has a similar one, which is not asked otherwise', async () => {
  const user = await createUser()
  await addCards(user, [
    { text: '蚂蚁', pinyin: 'ma3 yi3' },
    { text: '麻衣', pinyin: 'ma2 yi1' },
    { text: '蜜蜂', pinyin: 'mi4 feng1' },
    { text: '鳄鱼', pinyin: 'e4 yu2' },
    { text: '袋鼠', pinyin: 'dai4 shu3' },
  ])
  const { texts, similar } = await choose(user)
  expect([texts[0]!, similar!.word].toSorted()).toEqual(
    ['蚂蚁', '麻衣'].toSorted(),
  )
  expect(texts).toHaveLength(4)
  expect(texts).not.toContain(similar!.word)
})

test('has no pair of words that mean the same', async () => {
  const user = await createUser()
  await addCards(user, [
    { text: '协助', pinyin: 'xie2 zhu4', meaning: 'to help' },
    { text: '援助', pinyin: 'yuan2 zhu4', meaning: 'to help' },
  ])
  const { texts, similar } = await choose(user)
  expect(texts).toHaveLength(2)
  expect(similar).toBeUndefined()
})

test('takes words only from the source that was chosen', async () => {
  const user = await createUser()
  await addCards(user, [
    { text: '骆驼', pinyin: 'luo4 tuo5', lapses: 3 },
    { text: '刺猬', pinyin: 'ci4 wei5' },
    { text: '乌龟', pinyin: 'wu1 gui1' },
    { text: '海豚', pinyin: 'hai3 tun2', lapses: 3, dueInDays: -1 },
  ])
  const review = (text: string, daysAgo: number) =>
    rawDb.run(
      `UPDATE flashcard_directions SET last_review = ? WHERE flashcard_id IN
         (SELECT f.id FROM flashcards f JOIN phrases p ON p.id = f.phrase_id
          WHERE f.user_id = ? AND p.char_text = ?)`,
      [
        new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
        user.id,
        text,
      ],
    )
  review('骆驼', 5)
  review('刺猬', 5)
  review('乌龟', 0)
  review('海豚', 0)
  const texts = async (wishes: Partial<MixedPracticeInput>, by = user) =>
    (await choose(by, wishes)).texts.toSorted()
  expect(await texts({ source: 'shaky' })).toHaveLength(3)
  expect(await texts({ source: 'forgotten' })).toEqual(['骆驼'])
  expect(await texts({ source: 'recent' })).toEqual(['乌龟'])

  const { body: tag } = await user.request<{ id: number }>('POST', '/tags', {
    name: 'animals',
  })
  rawDb.run(
    `INSERT INTO flashcards_to_tags (flashcard_id, tag_id)
       SELECT f.id, ? FROM flashcards f JOIN phrases p ON p.id = f.phrase_id
       WHERE f.user_id = ? AND p.char_text = '刺猬'`,
    [tag.id, user.id],
  )
  const tagged = { source: 'tags', tagIds: [tag.id] } as const
  expect(await texts({ ...tagged, tagIds: [tag.id] })).toEqual(['刺猬'])
  expect(await texts({ source: 'tags' })).toEqual([])
  // the tag of somebody else has none of the own words
  expect(await texts({ ...tagged, tagIds: [tag.id] }, alice)).toEqual([])
})

test('refuses an unknown source', async () => {
  const { status } = await alice.request('POST', '/flashcards/mixed-practice', {
    source: 'all',
    tagIds: [],
  })
  expect(status).toBe(422)
})

test('the duel is about words that the user confused, mix-ups before single mistakes', async () => {
  const user = await createUser()
  await addCards(user, [
    { text: '蜻蜓', pinyin: 'qing1 ting2' },
    { text: '蝴蝶', pinyin: 'hu2 die2' },
    { text: '蟋蟀', pinyin: 'xi1 shuai4' },
    { text: '蚯蚓', pinyin: 'qiu1 yin3' },
  ])
  const mistake = { day: '2026-12-29', asked: '蜻蜓', isRight: false }
  const confuse = (item: string, times: number) =>
    user.request('PUT', '/training', {
      items: [
        {
          training: 'mix-ups',
          item,
          answers: Array(times).fill(mistake),
          isSoon: false,
          isLeftOut: false,
        },
      ],
    })
  await confuse('蚯蚓|蜻蜓', 1)
  await confuse('蝴蝶|蟋蟀', 2)
  for (let i = 0; i < 5; i++) {
    const { texts, similar } = await choose(user)
    expect([texts[0], similar?.word].toSorted()).toEqual(['蝴蝶', '蟋蟀'])
  }
})
