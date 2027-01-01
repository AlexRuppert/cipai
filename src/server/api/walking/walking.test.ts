import { RECENT_DAYS, type WordKind } from '@/lib/walking/words'
import db from '@/server/db/connection'
import {
  flashcardDirectionsTable,
  flashcardsTable,
  phrasesTable,
} from '@/server/db/schema'
import { createUser, phraseInput, type TestUser } from '@/test/api'
import { addDays, subDays } from 'date-fns'
import { eq } from 'drizzle-orm'
import { beforeAll, expect, test } from 'bun:test'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import type { WalkingDto } from './walking.schema'

const NOW = new Date()
const LONG_AGO = subDays(NOW, RECENT_DAYS + 5)
const LATER = addDays(NOW, 30)

/** Hanzi, pinyin, meaning, when it is due and when it was seen. */
const WORDS = [
  ['走路甲', 'zou3 lu4 jia3', 'to walk', subDays(NOW, 1), LONG_AGO],
  ['走路乙', 'zou3 lu4 yi3', 'walk', LATER, subDays(NOW, 2)],
  ['走路丙', 'zou3 lu4 bing3', 'library', LATER, LONG_AGO],
  ['走路丁', 'zou3 lu4 ding1', 'school', LATER, null],
  ['走路戊', 'zou3 lu4 wu4', '(particle)', NOW, NOW],
] as const

let alice: TestUser
const idOf = new Map<string, number>()

beforeAll(async () => {
  alice = await createUser()
  const added = await PhrasesService.addPhrases(
    WORDS.map(([charText, pinyin, meaning]) => ({
      ...phraseInput(charText, pinyin, meaning),
      example: {
        charText: `${charText}。`,
        pinyinText: pinyin,
        translation: 'x',
      },
    })),
  )
  // not in the order in which they were added
  for (const { id, key } of added) {
    const [charText, , , due, lastReview] = WORDS.find(([text]) =>
      key.startsWith(text),
    )!
    idOf.set(charText, id)
    const { body } = await alice.request<{ id: number }>(
      'POST',
      '/flashcards',
      {
        phraseId: id,
      },
    )
    if (lastReview)
      db.update(flashcardDirectionsTable)
        .set({ due, lastReview, reps: 3, stability: 10, state: 'reviewing' })
        .where(eq(flashcardDirectionsTable.flashcardId, body.id))
        .run()
  }
})

async function round(
  kind: WordKind = 'mixed',
  last: string[] = [],
  user = alice,
) {
  const query = new URLSearchParams({ kind })
  for (const charText of last) query.append('last', String(idOf.get(charText)))
  const { status, body } = await user.request<WalkingDto.Word[]>(
    'GET',
    `/walking/round?${query}`,
  )
  expect(status).toBe(200)
  return body
}
const texts = (words: WalkingDto.Word[]) =>
  words.map(({ charText }) => charText).toSorted()

test('takes due and recently learned words first, then others, but no new ones', async () => {
  const words = await round()
  expect(texts(words.slice(0, 2))).toEqual(['走路乙', '走路甲'])
  expect(texts(words)).toEqual(['走路丙', '走路乙', '走路甲'])
  const reasons = words.map(({ charText, reason }) => [charText, reason])
  expect(Object.fromEntries(reasons)).toEqual({
    走路甲: 'due',
    走路乙: 'recent',
    走路丙: 'other',
  })
  expect(texts(await round('recent'))).toEqual(['走路乙'])
  expect(await round('hard')).toEqual([])
})

test('takes the words of the round before last', async () => {
  const words = await round('mixed', ['走路甲', '走路乙'])
  expect(words[0]!.charText).toBe('走路丙')
})

test('says how the word, its meaning and its sentence are read', async () => {
  const words = await round()
  const word = words.find(({ charText }) => charText === '走路甲')!
  expect(word.meaning).toBe('to walk')
  expect(word.signs.meaning).toBe('tə wˈɔk')
  expect(word.signs.word).toMatch(/3.*4.*3$/)
  expect(word.signs.sentence).toContain(word.signs.word.slice(0, 2))
})

test('leaves out excluded words', async () => {
  const cards = db
    .select({ id: flashcardsTable.id })
    .from(flashcardsTable)
    .innerJoin(phrasesTable, eq(phrasesTable.id, flashcardsTable.phraseId))
    .where(eq(phrasesTable.charText, '走路丙'))
    .all()
  await alice.request('PUT', `/flashcards/${cards[0]!.id}/skills`, {
    skills: [],
  })
  expect(texts(await round())).toEqual(['走路乙', '走路甲'])
})

test('never takes words of another user', async () => {
  expect(await round('mixed', [], await createUser())).toEqual([])
})

test('gives the marked words, of the user only, and practices those that are not due', async () => {
  const bob = await createUser()
  await bob.request('POST', '/flashcards', { phraseId: idOf.get('走路乙') })
  const items = ['走路甲|zou3lu4jia3', '走路乙|zou3lu4yi3'].map((item) => ({
    training: 'walking',
    item,
    answers: [],
    isSoon: true,
    isLeftOut: false,
  }))
  const saved = await alice.request('PUT', '/training', { items })
  expect(saved.status).toBe(200)

  const find = async (user: TestUser, path: string) => {
    const { body } = await user.request<{
      items: { phrase: { charText: string } }[]
    }>('GET', path)
    return body.items.map(({ phrase }) => phrase.charText).toSorted()
  }
  expect(await find(alice, '/flashcards?hard=true')).toEqual([
    '走路乙',
    '走路甲',
  ])
  expect(await find(alice, '/flashcards/practice?hard=true')).toEqual([
    '走路乙',
  ])
  expect(await find(bob, '/flashcards?hard=true')).toEqual([])

  expect(texts(await round('hard'))).toEqual(['走路乙', '走路甲'])
  expect(await round('hard', [], bob)).toEqual([])
})

test('gives the sentences of a text with their translations, to its owner only', async () => {
  const content = '走路甲！iPhone。\n走路乙3。Hello.'
  const { body } = await alice.request<{ id: number }>(
    'POST',
    '/reader/texts',
    { content },
  )
  await alice.request('PUT', `/reader/texts/${body.id}/help`, {
    explanations: [
      {
        sentence: '走路甲！',
        explanation: { translation: 'Xiaoming walks!', parts: [] },
      },
    ],
  })
  const path = `/walking/text/${body.id}`
  const { body: text } = await alice.request<WalkingDto.Text>('GET', path)

  expect(text.sentences).toMatchObject([
    { start: 0, text: '走路甲！', translation: 'Xiaoming walks!' },
    { text: '走路乙3。', translation: null, signs: { translation: null } },
  ])
  expect(text.sentences[0]!.signs.translation).toContain('wˈɔks')
  expect(content.slice(text.sentences[1]!.start)).toStartWith('走路乙3。')
  const bob = await createUser()
  expect((await bob.request('GET', path)).status).toBe(404)

  const unprepared = async (user: TestUser) =>
    (await user.request<WalkingDto.Unprepared[]>('GET', '/walking/unprepared'))
      .body
  expect(await unprepared(alice)).toEqual([
    { id: body.id, sentences: 2, missing: 1 },
  ])
  expect(await unprepared(bob)).toEqual([])
  await alice.request('PUT', `/reader/texts/${body.id}/help`, {
    explanations: [
      {
        sentence: '走路乙3。',
        explanation: { translation: 'Three walk.', parts: [] },
      },
    ],
  })
  expect(await unprepared(alice)).toEqual([])
})
