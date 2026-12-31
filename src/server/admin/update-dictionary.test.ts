import { PhraseMaintenance } from '@/server/api/dictionary/phrases/phraseMaintenance'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
import db, { rawDb } from '@/server/db/connection'
import { findOrphans } from '@/server/db/orphans'
import {
  AI_SOURCE,
  characterComponentsTable,
  charactersTable,
  ORIGINAL_SOURCE,
  phrasesTable,
} from '@/server/db/schema'
import {
  createUser,
  phraseInput,
  segmentInput,
  type TestUser,
} from '@/test/api'
import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { updateCharacters, updateDictionary } from './update-dictionary'

type Word = PhraseDto.Input.Post

let alice: TestUser
let bob: TestUser

beforeAll(async () => {
  alice = await createUser()
  bob = await createUser()
})

afterEach(() => {
  expect(findOrphans()).toEqual([])
  // fails if the search index differs from the entries
  rawDb.run(
    "INSERT INTO phrases_definitions_fts (phrases_definitions_fts, rank) VALUES ('integrity-check', 1)",
  )
})

/** An entry of the source dictionary, which has a frequency. */
const word = (
  charText: string,
  pinyinText: string,
  definitions: string[],
  rest: Partial<Word> = {},
): Word => ({ charText, pinyinText, definitions, rank: 100, ...rest })

const rowsOf = (charText: string) =>
  db
    .select()
    .from(phrasesTable)
    .where(eq(phrasesTable.charText, charText))
    .all()

/** Adds words of the old edition and returns their ids. */
async function add(...words: Word[]): Promise<number[]> {
  await PhrasesService.addPhrases(words)
  return words.map(
    ({ charText, pinyinText }) =>
      rowsOf(charText).find((row) => row.pinyinText === pinyinText)!.id,
  )
}

/**
 * Updates to an edition that has only `words` of those with the Hanzi `texts`. All other
 * entries, such as those of other tests, stay as they are.
 */
function update(texts: string, ...words: Word[]) {
  const others = db
    .select()
    .from(phrasesTable)
    .where(eq(phrasesTable.isRetired, false))
    .all()
    .filter(({ charText }) => !texts.split(' ').includes(charText))
    .map(({ charText, pinyinText, definitions, measureWord, rank, hsk }) => ({
      charText,
      pinyinText,
      definitions,
      measureWord,
      rank,
      hsk,
    }))
  return updateDictionary([...others, ...words])
}

const NOTHING = { added: 0, changed: 0, moved: 0, removed: 0, kept: [] }

const ok = async <T>(request: Promise<{ status: number; body: T }>) => {
  const { status, body } = await request
  expect(status).toBeLessThan(300)
  return body
}
const addCard = async (user: TestUser, phraseId: number) =>
  (await ok(user.request<{ id: number }>('POST', '/flashcards', { phraseId })))
    .id
const setKnown = (user: TestUser, phraseId: number) =>
  ok(
    user.request('PUT', '/reader/known', {
      phraseIds: [phraseId],
      isKnown: true,
    }),
  )
const skip = (user: TestUser, phraseId: number) =>
  ok(user.request('PUT', '/suggestions/skipped', { phraseId, isSkipped: true }))
const addList = async (
  user: TestUser,
  name: string,
  words: { charText: string; pinyinText?: string; section?: string }[],
) =>
  (
    await ok(
      user.request<{ id: number }>('POST', '/word-lists', { name, words }),
    )
  ).id
const listWords = async (user: TestUser, id: number) =>
  (
    await ok(
      user.request<WordListDto.Output.Word[]>('GET', `/word-lists/${id}/words`),
    )
  ).map(({ charText, pinyinText }) => `${charText} ${pinyinText}`)
/** The entries that the cards of a user are about, by the id of the card. */
const cardsOf = (user: TestUser) =>
  new Map(
    rawDb
      .query<{ id: number; phraseId: number }, [string]>(
        'SELECT id, phrase_id AS phraseId FROM flashcards WHERE user_id = ?',
      )
      .all(user.id)
      .map(({ id, phraseId }) => [id, phraseId]),
  )

describe('a changed reading', () => {
  test('keeps the entry, and so cards, marks and lists', async () => {
    const [id] = await add(word('宝宝', 'bao3bao3', ['darling']))
    const card = await addCard(alice, id!)
    await setKnown(bob, id!)
    const list = await addList(bob, 'Family', [
      { charText: '宝宝', pinyinText: 'bao3bao3' },
    ])

    const next = word('宝宝', 'bao3bao5', ['darling; baby'])
    expect(await update('宝宝', next)).toEqual({
      ...NOTHING,
      changed: 1,
      moved: 1,
    })
    expect(rowsOf('宝宝')).toEqual([
      expect.objectContaining({
        id,
        key: '宝宝-bao3bao5',
        pinyinText: 'bao3bao5',
        pinyinTextNoTones: 'baobao',
        definitions: ['darling; baby'],
      }),
    ])
    expect(cardsOf(alice).get(card)).toBe(id!)
    expect([...cardsOf(bob).values()]).toContain(id!)
    expect(await listWords(bob, list)).toEqual(['宝宝 bao3bao5'])
    expect(await update('宝宝', next)).toEqual(NOTHING)
  })

  test('leads to the entry that has the new one already', async () => {
    const [old, present] = await add(
      word('贩子', 'fan4zi3', ['trafficker']),
      word('贩子', 'fan4zi5', ['trafficker']),
    )
    const card = await addCard(alice, old!)
    await skip(bob, old!)
    const list = await addList(alice, 'Jobs', [
      { charText: '贩子', pinyinText: 'fan4zi3' },
      { charText: '贩子', pinyinText: 'fan4zi5' },
    ])
    const next = word('贩子', 'fan4zi5', ['trafficker'])
    expect(await update('贩子', next)).toEqual({
      ...NOTHING,
      moved: 1,
      removed: 1,
    })
    expect(rowsOf('贩子').map(({ id }) => id)).toEqual([present!])
    expect(cardsOf(alice).get(card)).toBe(present!)
    expect(
      rawDb
        .query('SELECT user_id FROM skipped_phrases WHERE phrase_id = ?')
        .all(present!),
    ).toEqual([{ user_id: bob.id }])
    expect(await listWords(alice, list)).toEqual(['贩子 fan4zi5'])
  })

  test('takes no card from somebody who has both', async () => {
    const [old, present] = await add(
      word('落空', 'luo4kong4', ['to fail']),
      word('落空', 'luo4kong1', ['to fail']),
    )
    const cards = [await addCard(bob, old!), await addCard(bob, present!)]
    const card = await addCard(alice, old!)
    const next = word('落空', 'luo4kong1', ['to fail'])
    expect(await update('落空', next)).toEqual({
      ...NOTHING,
      moved: 1,
      kept: ['落空 luo4kong4'],
    })
    expect(cards.map((id) => cardsOf(bob).get(id))).toEqual([old, present])
    expect(cardsOf(alice).get(card)).toBe(present!)
    expect(await update('落空', next)).toEqual({
      ...NOTHING,
      kept: ['落空 luo4kong4'],
    })
  })
})

describe('contents', () => {
  const example = {
    charText: '他是我的邻居。',
    pinyinText: 'ta1 shi4 wo3 de5 lin2 ju1',
    translation: 'He is my neighbor.',
  }

  test('are replaced, but not those of AI, of users or corrected ones', async () => {
    const texts = ['卯卯', '辰辰', '巳巳', '午午']
    const pinyin = ['mao3mao3', 'chen2chen2', 'si4si4', 'wu3wu3']
    const edition = (definition: string, rank: number) =>
      texts.map((text, i) =>
        word(text, pinyin[i]!, [definition], {
          rank,
          measureWord: definition === 'old' ? '册' : '本',
          ...(definition === 'new' && { hsk: 3 }),
        }),
      )
    const [original, corrected, ofAi, custom] = edition('old', 50)
    await add(
      original!,
      corrected!,
      { ...ofAi!, source: AI_SOURCE, rank: undefined },
      { ...custom!, source: 'custom', rank: undefined },
    )
    PhraseMaintenance.correctPhrase('辰辰-chen2chen2', {
      definitions: ['mine'],
      measureWord: '部',
    })
    await update(texts.join(' '), ...edition('new', 60))
    expect(
      texts.map((text) => {
        const [row] = rowsOf(text)
        return [row!.definitions[0], row!.measureWord, row!.rank, row!.hsk]
      }),
    ).toEqual([
      ['new', '本', 60, 3],
      ['mine', '部', 60, 3],
      ['old', '册', 999_999, 3],
      ['old', '册', 999_999, 3],
    ])
  })

  test('are replaced too if AI only added something, which stays', async () => {
    const old = [
      word('邻居', 'lin2ju1', ['neighbor', 'next door']),
      word('邻里', 'lin2li3', ['neighborhood'], { measureWord: '头' }),
      word('邻国', 'lin2guo2', ['country'], { measureWord: '头' }),
    ]
    await add(...old)
    PhraseMaintenance.saveExplanation(
      '邻居-lin2ju1',
      { usage: 'Common.', mainMeanings: ['next door'] },
      { example, measureWord: '位' },
    )
    for (const key of ['邻里-lin2li3', '邻国-lin2guo2'])
      PhraseMaintenance.saveExplanation(key, undefined, { example })
    const texts = '邻居 邻里 邻国'
    const next = [
      word('邻居', 'lin2ju1', ['neighbor', '(coll.) next door; nearby']),
      word('邻里', 'lin2li3', ['neighborhood'], { measureWord: '个' }),
      // it needs none
      word('邻国', 'lin2guo2', ['country'], { measureWord: null }),
    ]
    await update(texts, ...next)
    const [neighbor] = rowsOf('邻居')
    expect(neighbor).toMatchObject({
      source: AI_SOURCE,
      definitions: ['neighbor', '(coll.) next door; nearby'],
      measureWord: '位',
      exampleCharText: example.charText,
      explanation: {
        usage: 'Common.',
        mainMeanings: ['(coll.) next door; nearby'],
      },
    })
    expect(rowsOf('邻里')[0]!.measureWord).toBe('个')
    expect(rowsOf('邻国')[0]!.measureWord).toBeNull()
    expect(await update(texts, ...next)).toEqual(NOTHING)

    // the meaning that AI picked is gone
    await update(texts, word('邻居', 'lin2ju1', ['neighbor']), ...next.slice(1))
    expect(rowsOf('邻居')[0]!.explanation).toEqual({ usage: 'Common.' })
  })

  test('come with an example, which replaces none of AI or a person', async () => {
    const sentence = (translation: string) => ({ ...example, translation })
    const names = [
      '近邻 jin4lin2',
      '远邻 yuan3lin2',
      '左邻 zuo3lin2',
      '右邻 you4lin2',
    ]
    const edition = (rest: Partial<Word>) =>
      names.map((name) => {
        const [charText, pinyinText] = name.split(' ')
        return word(charText!, pinyinText!, ['neighbor'], rest)
      })
    await add(...edition({}))
    PhraseMaintenance.saveExplanation('远邻-yuan3lin2', undefined, {
      example: sentence('AI'),
    })
    PhraseMaintenance.saveExplanation('左邻-zuo3lin2', undefined, {
      measureWord: '位',
    })
    PhraseMaintenance.correctPhrase('右邻-you4lin2', {
      example: sentence('person'),
    })
    const texts = names.map((name) => name.split(' ')[0]!)
    const updateTo = (translation: string) =>
      update(
        texts.join(' '),
        ...edition({
          example: sentence(translation),
          partsOfSpeech: ['noun', 'verb'],
        }),
      )
    const translations = () =>
      texts.map((text) => rowsOf(text)[0]!.exampleTranslation)
    await updateTo('first')
    expect(translations()).toEqual(['first', 'AI', 'first', 'person'])
    expect(rowsOf('近邻')[0]).toMatchObject({
      source: ORIGINAL_SOURCE,
      isCorrected: false,
      exampleCharText: example.charText,
      partsOfSpeech: ['noun', 'verb'],
    })
    expect(await updateTo('first')).toEqual(NOTHING)

    await updateTo('second')
    expect(translations()).toEqual(['second', 'AI', 'first', 'person'])
    // the example is no reason to keep an entry
    const { removed } = await update(texts.join(' '))
    expect(removed).toBe(1)
    expect(rowsOf('近邻')).toEqual([])
  })

  test('start again if the entry was deleted while a card needed it', async () => {
    const texts = ['酉酉', '戌戌']
    const keys = ['酉酉-you3you3', '戌戌-xu1xu1']
    const [ofAi, completed] = await add(
      {
        ...word('酉酉', 'you3you3', ['wrong'], { measureWord: '头', example }),
        source: AI_SOURCE,
        rank: undefined,
      },
      word('戌戌', 'xu1xu1', ['old']),
    )
    PhraseMaintenance.saveExplanation(keys[1]!, { usage: 'No.' }, { example })
    await addCard(alice, ofAi!)
    await addCard(alice, completed!)
    for (const key of keys)
      expect(PhraseMaintenance.deletePhrase(key)).toBe('retired')

    const next = [
      word('酉酉', 'you3you3', ['right']),
      word('戌戌', 'xu1xu1', ['right']),
    ]
    await update(texts.join(' '), ...next)
    expect(texts.flatMap(rowsOf)).toEqual(
      [ofAi, completed].map((id) =>
        expect.objectContaining({
          id,
          source: ORIGINAL_SOURCE,
          isRetired: false,
          definitions: ['right'],
          measureWord: null,
          rank: 100,
          exampleCharText: '',
          explanation: null,
        }),
      ),
    )
    expect(await update(texts.join(' '), ...next)).toEqual(NOTHING)
  })
})

test('words that the new edition lacks stay only if something needs them', async () => {
  const uses: Record<string, (id: number, text: string) => unknown> = {
    '大桌 da4zhuo1': () => {},
    '大树 da4shu4': (id) => addCard(alice, id),
    '大船 da4chuan2': (id) => setKnown(bob, id),
    '大伞 da4san3': (id) => skip(bob, id),
    '大碗 da4wan3': (_, charText) => addList(alice, charText, [{ charText }]),
    '大锅 da4guo1': (_, content) =>
      ok(alice.request('POST', '/reader/texts', { content })),
    '大钟 da4zhong1': (_, text) =>
      PhrasesService.addPhrases([
        {
          ...phraseInput(`${text}楼`, 'da4zhong1lou2', 'bell tower'),
          source: AI_SOURCE,
          segments: [segmentInput(text, 'da4zhong1', 'big bell', 0)],
        },
      ]),
    '大灯 da4deng1': () =>
      PhraseMaintenance.saveExplanation('大灯-da4deng1', { usage: 'Rare.' }),
    '大刀 da4dao1': () =>
      PhraseMaintenance.correctPhrase('大刀-da4dao1', {
        definitions: ['sword'],
      }),
  }
  const names = Object.keys(uses)
  const texts = names.map((name) => name.split(' ')[0]!)
  const ids = await add(
    ...names.map((name) => {
      const [charText, pinyinText] = name.split(' ')
      return word(charText!, pinyinText!, ['big thing'], { hsk: 5 })
    }),
  )
  for (const [index, name] of names.entries())
    await uses[name]!(ids[index]!, texts[index]!)

  const { removed, kept } = await update(texts.join(' '))
  expect({ removed, kept }).toEqual({ removed: 1, kept: names.slice(1) })
  expect(rowsOf('大桌')).toEqual([])
  // only the new edition knows which words are in the syllabus
  expect(rowsOf('大树')[0]!.hsk).toBe(999_999)
  expect(await update(texts.join(' '))).toEqual({ ...NOTHING, kept })
})

test('wrong words of the ready-made lists are corrected, with the cards of who has them', async () => {
  const words = [word('别', 'bie4', ['other']), word('别', 'bie2', ["don't"])]
  const [wrong, right] = await add(...words)
  const section = 'Part 1'
  const entry = { charText: '别', pinyinText: 'bie4' }
  const ready = await addList(alice, 'HSK 2', [{ ...entry, section }])
  const own = await addList(bob, 'Mine', [entry])
  const cards = [await addCard(alice, wrong!), await addCard(bob, wrong!)]

  await update('别', ...words)
  expect(await listWords(alice, ready)).toEqual(['别 bie2'])
  expect(cardsOf(alice).get(cards[0]!)).toBe(right!)
  // somebody else chose this reading
  expect(await listWords(bob, own)).toEqual(['别 bie4'])
  expect(cardsOf(bob).get(cards[1]!)).toBe(wrong!)
  expect(await update('别', ...words)).toEqual(NOTHING)
})

test('saved texts are split again at the next visit', async () => {
  await add(word('棒冰', 'bang4bing1', ['popsicle']))
  const { id } = await ok(
    alice.request<{ id: number }>('POST', '/reader/texts', {
      content: '棒冰！',
    }),
  )
  const pinyin = () =>
    rawDb
      .query<{ pinyin: string | null }, [number]>(
        'SELECT pinyin FROM reader_texts WHERE id = ?',
      )
      .get(id)!.pinyin
  expect(pinyin()).toBe('bang4 bing1 ')
  await update('棒冰', word('棒冰', 'bang4bing5', ['popsicle']))
  expect(pinyin()).toBeNull()
  await ok(alice.request('GET', '/reader/texts'))
  expect(pinyin()).toBe('bang4 bing5 ')
  await update('棒冰', word('棒冰', 'bang4bing5', ['popsicle']))
  expect(pinyin()).toBe('bang4 bing5 ')
})

test('characters lose readings and parts that are gone, unless AI wrote about them', async () => {
  const character = (char: string, pinyin: string) => ({
    char,
    trad: char,
    pinyin,
    definitions: ['x'],
  })
  const old = [
    character('姥', 'lao3'),
    character('姥', 'mu3'),
    character('匹', 'pi3'),
    character('匹', 'pi1'),
  ]
  await CharactersService.addCharacters(old)
  await CharactersService.addCharacterComponents([
    { char: '姥', decomposition: ['女', '老'] },
    { char: '匹', decomposition: ['匚', '儿'] },
  ])
  CharactersService.saveAiAnswer('匹-pi1', { memoryAid: 'A horse.' })
  // like the seeds, which have no ids
  const others = db
    .select()
    .from(charactersTable)
    .all()
    .map((row) => ({ ...row, id: undefined }))
  const parts = db.select().from(characterComponentsTable).all()
  const update = () =>
    updateCharacters(
      others.filter(({ key }) => key !== '姥-mu3' && key !== '匹-pi1'),
      parts.filter(({ char }) => char !== '匹'),
    )
  expect((await update()).removed).toBe(1)
  const readings = (char: string) =>
    db
      .select({ pinyin: charactersTable.pinyin })
      .from(charactersTable)
      .where(eq(charactersTable.char, char))
      .all()
      .map(({ pinyin }) => pinyin)
  expect(readings('姥')).toEqual(['lao3'])
  expect(readings('匹')).toEqual(['pi3', 'pi1'])
  expect(
    db
      .select({ char: characterComponentsTable.char })
      .from(characterComponentsTable)
      .all()
      .map(({ char }) => char),
  ).not.toContain('匹')
  const rows = db.select().from(charactersTable).all()
  expect((await update()).removed).toBe(0)
  expect(db.select().from(charactersTable).all()).toEqual(rows)
})
