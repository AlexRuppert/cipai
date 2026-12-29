import { expect, test } from 'bun:test'
import {
  choiceOf,
  guessFor,
  meaningOf,
  questionForEach,
  splitExample,
  toneOptions,
  triesFor,
  type Introduction,
} from './introduction'
import type { ReviewItem } from './review'

const word = (charText: string, pinyinText: string) => ({
  charText,
  pinyinText,
})
const service = (introduction?: Partial<Introduction>) =>
  ({
    flashcard: {
      phrase: {
        ...word('服务', 'fu2wu4'),
        definitions: ['to serve', 'service', 'CL:項|项[xiang4]'],
      },
    },
    introduction,
  }) as unknown as ReviewItem

const WRONG = [
  { ...word('跑', 'pao3'), definitions: ['to run', 'to flee', 'third'] },
  { ...word('大树', 'da4shu4'), definitions: ['tree'] },
  { ...word('蓝色', 'lan2se4'), definitions: ['blue'] },
]
const MEANINGS = ['to run; to flee', 'tree', 'blue']

test('a word is tried from easy to hard, its new characters in between', () => {
  const tries = triesFor(
    service({
      wrongWords: WRONG,
      characters: [
        {
          char: '服',
          pinyin: 'fu2',
          parts: [
            { char: '月', definition: 'moon' },
            { char: '又', definition: 'again' },
          ],
          roles: [],
          relatives: null,
          wrongParts: ['口', '木'],
          lookalikes: ['报', '朋', '股'],
        },
        {
          char: '务',
          pinyin: 'wu4',
          parts: [],
          roles: [],
          relatives: null,
          wrongParts: [],
          lookalikes: ['条', '各', '备'],
        },
      ],
    }),
    { random: () => 0 },
  )
  expect(tries).toMatchObject([
    {
      kind: 'meaning',
      right: 'to serve; service',
      wrong: MEANINGS,
    },
    { kind: 'build', right: '服', parts: ['月', '又'], wrong: ['口', '木'] },
    { kind: 'find', right: '务', wrong: ['条', '各', '备'] },
    { kind: 'tones', right: 'fú wù' },
  ])
})

const kinds = (item: ReviewItem, random = () => 0, canHear = true) =>
  triesFor(item, { canHear, random }).map(({ kind }) => kind)
const EXAMPLE = {
  charText: '这里的服务很好。',
  pinyinText: '',
  translation: '',
}
const withExample = (item: ReviewItem, charText = EXAMPLE.charText) =>
  ({
    ...item,
    flashcard: {
      phrase: { ...item.flashcard.phrase, example: { ...EXAMPLE, charText } },
    },
  }) as unknown as ReviewItem

test('without new characters, the word is put together, and an example adds a gap', () => {
  const item = withExample(service({ wrongWords: WRONG }))
  expect(kinds(item)).toEqual(['meaning', 'order', 'tones', 'gap'])
  // the other question about the meaning and about the sound
  expect(kinds(item, () => 0.99)).toEqual(['word', 'order', 'hear', 'gap'])
  expect(kinds(item, () => 0.99, false)).not.toContain('hear')
  const order = triesFor(item, { random: () => 0 })[1]!
  expect(order).toMatchObject({ kind: 'order', right: '服务' })
  expect(order.wrong).toHaveLength(3)
})

test('a gap needs a sentence with the word once, and no wrong word in it', () => {
  const split = (text: string) =>
    splitExample(withExample(service(), text).flashcard.phrase)
  expect(split('这里的服务很好。')).toEqual(['这里的', '很好。'])
  expect(split('服务。')).toBeNull()
  expect(split('服务就是服务。')).toBeNull()
  expect(split('没有。')).toBeNull()
  const item = withExample(service({ wrongWords: WRONG }), '我跑去要服务。')
  expect(kinds(item)).not.toContain('gap')
})

test('a guess takes the place of the question about the meaning', () => {
  const item = service({ wrongWords: WRONG, isGuessable: true })
  expect(guessFor(item)).toMatchObject({ kind: 'meaning', wrong: MEANINGS })
  expect(kinds(item)).toEqual(['order', 'tones'])
  expect(guessFor(service({ wrongWords: WRONG }))).toBeNull()
  expect(guessFor(service({ isGuessable: true }))).toBeNull()
})

test('practice asks one question for each word, of all kinds in turn', () => {
  const item = withExample(service({ wrongWords: WRONG }))
  const asked = questionForEach(Array(12).fill(item), { canHear: true })
  const times = new Map<string, number>()
  for (const { question } of asked)
    times.set(question.kind, (times.get(question.kind) ?? 0) + 1)
  expect(times.size).toBe(6)
  expect(new Set(times.values())).toEqual(new Set([2]))
})

test('a meaning leaves out rare uses, unless there is nothing else', () => {
  expect(
    meaningOf({
      definitions: ['cat', '(dialect) to hide oneself', '(coll.) modem'],
    }),
  ).toBe('cat')
  expect(meaningOf({ definitions: ['(old) mandarin'] })).toBe('(old) mandarin')
})

test('without anything from the server, only the tones are asked', () => {
  expect(triesFor(service()).map(({ kind }) => kind)).toEqual(['tones'])
})

test('every tone is offered for a single syllable', () => {
  const { right, wrong } = toneOptions(word('书', 'shu1'))!
  expect([right, ...wrong].toSorted()).toEqual(
    ['shū', 'shú', 'shǔ', 'shù'].toSorted(),
  )
})

test('each tone of two syllables is there twice, so that none stands out', () => {
  for (let i = 0; i < 50; i++) {
    const { right, wrong } = toneOptions(word('服务', 'fu2wu4'))!
    const options = [right, ...wrong]
    expect(new Set(options).size).toBe(4)
    for (const place of [0, 1]) {
      const syllables = options.map((option) => option.split(' ')[place])
      expect(new Set(syllables).size).toBe(2)
    }
  }
})

test('the way a word is spoken is never offered as wrong', () => {
  for (let i = 0; i < 50; i++) {
    expect(toneOptions(word('你好', 'ni3hao3'))!.wrong.join()).not.toContain(
      'ní',
    )
    for (const option of toneOptions(word('不对', 'bu4dui4'))!.wrong)
      expect(option).toStartWith('bù ')
  }
})

test('a neutral tone stays, and what has no clear tones is not asked', () => {
  const { wrong } = toneOptions(word('妈妈', 'ma1ma5'))!
  expect(wrong).toEqual(['má ma', 'mǎ ma', 'mà ma'])
  expect(toneOptions(word('的', 'de5'))).toBeNull()
  expect(toneOptions(word('一点儿', 'yi4dian3r5'))).toBeNull()
  expect(toneOptions(word('我不知道啊', 'wo3bu4zhi1dao4a5'))).toBeNull()
})

test('an answer says which words or characters were confused', () => {
  const item = service({ wrongWords: WRONG })
  const offered = ['跑', '大树', '蓝色']
  const meaning = {
    kind: 'meaning' as const,
    right: 'to serve',
    wrong: MEANINGS,
  }
  expect(choiceOf(item, meaning, 'tree')).toEqual({
    asked: '服务',
    chosen: '大树',
    offered,
  })
  expect(choiceOf(item, meaning, 'to serve')?.chosen).toBe('服务')
  const find = { kind: 'find' as const, right: '服', wrong: ['报'] }
  expect(choiceOf(item, find, '报')).toEqual({
    asked: '服',
    chosen: '报',
    offered: ['报'],
  })
  const tones = { kind: 'tones' as const, right: 'fú', wrong: ['fù'] }
  expect(choiceOf(item, tones, 'fù')).toBeNull()
})
