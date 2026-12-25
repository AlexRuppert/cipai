import { createUser, phraseInput, type TestUser } from '@/test/api'
import { ORIGINAL_SOURCE, skippedPhrasesTable } from '@/server/db/schema'
import db from '@/server/db/connection'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, test } from 'bun:test'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import type { SuggestionsDto } from './suggestions.schema'

// Ranks and characters that no other test uses.
const WORDS = [
  ['鲸鱼', 'jing1yu2', 'whale', 7001],
  ['鲨鱼', 'sha1yu2', 'shark', 7002],
  ['鲸鲨', 'jing1sha1', 'whale shark', 7003],
  ['鲸吞', 'jing1tun1', 'to swallow whole', 7004],
  ['鲸魔', 'jing1mo2', 'bastard', 7005],
  ['獭祭', 'ta3ji4', 'otter offering', 7006],
  ['獭', 'ta3', 'otter', 7008],
  ['獭', 'lai4', 'invented second reading', 7009],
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
      ...phraseInput('鲸船', 'jing1chuan2', 'of AI'),
      source: 'LLM',
    },
  ])
  for (const { id, key } of added) ids[key.split('-')[0]!] = id
  for (const name of ['鲸鱼', '鲨鱼']) await learn(alice, name)
})

async function learn(user: TestUser, name: string) {
  const { body } = await user.request<{ id: number }>('POST', '/flashcards', {
    phraseId: ids[name],
  })
  await user.request('POST', `/flashcards/${body.id}/reviews`, {
    ratings: [{ direction: 'hanzi_to_meaning', rating: 'good', reps: 0 }],
  })
}

/** As after "Explain" on an entry without an example. */
const fillByAi = (user: TestUser, key: string) =>
  user.request('PUT', '/dictionary/phrases/explanation', {
    key,
    explanation: { usage: 'Explained.' },
    example: { charText: '好', pinyinText: 'hao3', translation: 'good' },
  })

const list = async (user: TestUser) =>
  (await user.request<SuggestionsDto.List>('GET', '/suggestions')).body
const names = async (user: TestUser) =>
  (await list(user)).words
    .map(({ charText }) => charText)
    .filter((name) => name in ids)
const wordsWith = async (
  user: TestUser,
  char: string,
  pinyin: string,
  more = '',
) => {
  const { body } = await user.request<SuggestionsDto.Character>(
    'GET',
    `/suggestions/character?char=${encodeURIComponent(char)}&pinyin=${pinyin}${more}`,
  )
  const texts = (words: { charText: string }[]) => words.map((w) => w.charText)
  return { ...body, own: texts(body.own), others: texts(body.others) }
}

test('an original word stays suggested when AI fills in an example', async () => {
  const before = [await names(alice), await wordsWith(alice, '鲸', 'jing1')]
  const { status, body } = await fillByAi(alice, '鲸吞-jing1tun1')
  expect(status).toBe(200)
  expect(body).toMatchObject({ source: 'LLM' })
  expect([await names(alice), await wordsWith(alice, '鲸', 'jing1')]).toEqual(
    before,
  )
  expect(before[0]).toContain('鲸吞')
})

describe('suggested words', () => {
  test('are made of the characters this user knows, and say why', async () => {
    const { words, isStart } = await list(alice)
    expect(isStart).toBe(false)
    expect(
      words.map(({ charText }) => charText).filter((n) => n in ids),
    ).toEqual(['鲸鲨', '鲸吞'])
    expect(words.find(({ id }) => id === ids['鲸鲨'])).toMatchObject({
      known: [
        { char: '鲸', word: '鲸鱼' },
        { char: '鲨', word: '鲨鱼' },
      ],
      newText: '',
    })
    expect(await names(bob)).toEqual([])
    expect((await list(bob)).isStart).toBe(true)
  })

  test('do not build on words that were never reviewed', async () => {
    const user = await createUser()
    await user.request('POST', '/flashcards', { phraseId: ids['鲸鱼'] })
    expect(await names(user)).toEqual([])
    expect((await list(user)).isStart).toBe(false)
  })

  test('disappear when added or known, for this user only', async () => {
    const carol = await createUser()
    await learn(carol, '鲸鱼')
    await learn(carol, '鲨鱼')
    await carol.request('PUT', '/reader/known', {
      phraseIds: [ids['鲸鲨']],
      isKnown: true,
    })
    expect(await names(carol)).toEqual(['鲸吞'])
    await carol.request('POST', '/flashcards/many', {
      phraseIds: [ids['鲸吞']],
    })
    expect(await names(carol)).toEqual([])
    expect(await names(alice)).toEqual(['鲸鲨', '鲸吞'])
  })

  test('can be hidden for a while, which can be taken back', async () => {
    const skip = (user: TestUser, isSkipped: boolean, phraseId = ids['鲸鲨']) =>
      user.request('PUT', '/suggestions/skipped', { phraseId, isSkipped })
    await skip(alice, true)
    await skip(alice, true)
    expect(await names(alice)).toEqual(['鲸吞'])
    await skip(bob, false)
    expect(await names(alice)).toEqual(['鲸吞'])

    // after a month
    db.update(skippedPhrasesTable)
      .set({ until: new Date(Date.now() - 1000) })
      .where(eq(skippedPhrasesTable.userId, alice.id))
      .run()
    expect(await names(alice)).toEqual(['鲸鲨', '鲸吞'])

    await skip(alice, true)
    await skip(alice, false)
    expect(await names(alice)).toEqual(['鲸鲨', '鲸吞'])
    expect((await skip(alice, true, -1)).status).toBe(200)
  })
})

describe('words with a character', () => {
  test('shows the words of this user and others to add', async () => {
    expect(await wordsWith(alice, '鲸', 'jing1')).toEqual({
      own: ['鲸鱼'],
      ownTotal: 1,
      others: ['鲸鲨', '鲸吞'],
    })
    expect(await wordsWith(bob, '鲸', 'jing1')).toEqual({
      own: [],
      ownTotal: 0,
      others: ['鲸鱼', '鲸鲨', '鲸吞'],
    })
  })

  test('can include the character itself, for a reading that is new', async () => {
    const itself = '&withItself=true'
    expect((await wordsWith(bob, '獭', 'lai4')).others).toEqual([])
    expect((await wordsWith(bob, '獭', 'lai4', itself)).others).toEqual(['獭'])
    expect((await wordsWith(bob, '獭', 'ta3', itself)).others).toEqual([
      '獭祭',
      '獭',
    ])

    // the same character with another reading is another word
    const user = await createUser()
    await user.request('POST', '/flashcards', { phraseId: ids['獭'] })
    const [ta, lai] = [
      await wordsWith(user, '獭', 'ta3', itself),
      await wordsWith(user, '獭', 'lai4', itself),
    ]
    expect([ta.own, lai.own].toSorted()).toEqual([[], ['獭']])
    expect([ta.others, lai.others].flat().filter((w) => w === '獭')).toEqual([
      '獭',
    ])
  })

  test('looks only for the same reading', async () => {
    expect(await wordsWith(alice, '鲸', 'qing2')).toEqual({
      own: [],
      ownTotal: 0,
      others: [],
    })
  })

  test('refuses a missing character', async () => {
    const path = '/suggestions/character?char=&pinyin=a1'
    expect((await alice.request('GET', path)).status).toBe(422)
  })
})
