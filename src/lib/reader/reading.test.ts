import { sentenceAt } from './sentences'
import { describe, expect, test } from 'bun:test'
import {
  arrangeLines,
  countWords,
  cutText,
  describeText,
  findNewWords,
  isText,
  MAX_TEXT_LENGTH,
  measureText,
  nextLines,
  nextWord,
  statusOf,
  levelOfText,
  withAdded,
  withKnown,
  wordsWithin,
  wordOf,
  type ReaderWord,
} from './reading'
import {
  EMPTY_TEXT,
  findTexts,
  followTexts,
  parseSavedText,
  switchText,
} from './saved-text'

const word = (id: number, changes: Partial<ReaderWord> = {}): ReaderWord => ({
  id,
  charText: `词${id}`,
  rank: 1000,
  level: null,
  isKnown: false,
  ...changes,
})

test('a word is known from Familiar on, or if the user says so', () => {
  expect(statusOf(word(1))).toBe('new')
  expect(statusOf(word(1, { isKnown: true }))).toBe('known')
  expect([0, 1, 2, 4].map((level) => statusOf(word(1, { level })))).toEqual([
    'learning',
    'learning',
    'known',
    'known',
  ])
})

test('the level of a text is that of most of its words', () => {
  const ranked = (...ranks: number[]) => ranks.map((rank) => ({ rank }))
  const rare = [90_000, 90_000, 90_000, 90_000]
  const easy = Array.from({ length: 18 }, (_, i) => i + 1)
  // a fifth may be rarer, not more
  expect(levelOfText(ranked(...easy.slice(2), ...rare))).toBe(1)
  expect(levelOfText(ranked(...easy.slice(3), 3000, ...rare))).toBe(4)
  expect(levelOfText(ranked(...easy.map(() => 9000), 1, 2))).toBe(7)
  // the frequency of some words is not known
  expect(levelOfText(ranked(...easy, 1, 2, ...rare.map(() => 999_999)))).toBe(1)
  // names and punctuation have no word
  expect(levelOfText([...ranked(...easy), undefined, undefined])).toBeNull()
})

test('words said to be known are in the library', () => {
  const words: (ReaderWord & { hasFlashcards?: boolean })[] = [word(1), word(2)]
  const known = withKnown(words, [{ id: 2, level: 1 }], true)
  expect(known).toEqual([
    word(1),
    { ...word(2, { isKnown: true, level: 1 }), hasFlashcards: true },
  ])
  expect(withKnown(known, [{ id: 2, level: null }], false)[1]).toMatchObject({
    isKnown: false,
    hasFlashcards: false,
  })
})

test('added words are in the library and not learned yet', () => {
  const words = [word(1), word(2)]
  expect(withAdded(words, ({ id }) => id === 2)).toEqual([
    word(1),
    { ...word(2, { level: 0 }), hasFlashcards: true },
  ])
})

test('lines are drawn in steps of about the same size', () => {
  const line = (parts: number) =>
    Array.from({ length: parts }, () => ({ before: '', text: '好', after: '' }))
  const lines = [line(5), line(0), line(5), line(30), line(1)]
  expect(nextLines(lines, 0, 10)).toBe(3)
  expect(nextLines(lines, 3, 10)).toBe(4)
  expect(nextLines(lines, 4, 10)).toBe(5)
})

const NEXT = { id: 4, title: 'Bye', text: '再见' }

describe('several texts', () => {
  const saved = { ...EMPTY_TEXT, id: 3, text: '好', position: 7, sound: false }

  test('are each opened where the user left them', () => {
    const next = switchText(saved, NEXT)
    expect(next).toMatchObject({ ...NEXT, position: 0, sound: false })
    expect(switchText(next, { id: 3, title: '', text: '好' }).position).toBe(7)
  })

  test('follow what happened on another device', () => {
    const next = switchText(saved, NEXT)
    const texts = [
      { id: 4, title: 'Ciao', origin: 'ai' as const, isFinished: true },
    ]
    const followed = followTexts(next, texts)
    expect(followed).toMatchObject({
      id: 4,
      title: 'Ciao',
      text: '再见',
      origin: 'ai',
      isFinished: true,
      places: {},
    })
    // deleted there, so it is only here now
    expect(followTexts(next, [])).toMatchObject({ id: null, text: '再见' })
  })

  test('are found by all words, and show where', () => {
    const story = {
      id: 1,
      title: null,
      content: '小猫\n\n很久以前有一只小猫，它每天都在花园里抓老鼠。',
    }
    const texts = [story, { id: 2, title: null, content: 'Menu 菜单\n米饭' }]
    const find = (query: string) => findTexts(texts, query)
    expect(find('').map(({ heading }) => heading)).toEqual([
      '小猫',
      'Menu 菜单',
    ])
    expect(find('')[1]!.excerpt).toBe('米饭')
    expect(find('menu 米饭').map(({ id }) => id)).toEqual([2])
    expect(find('menu 老鼠')).toEqual([])
    expect(find('老鼠')[0]!.excerpt).toBe('…每天都在花园里抓老鼠。')
  })
})

describe('the heading of a text', () => {
  const content = `${'一'.repeat(20)}二三。\n四`
  const show = (title: string | null, query = '') =>
    findTexts([{ title, content }], query).map(({ heading, excerpt }) => [
      heading,
      excerpt,
    ])

  test('is its title, or else only the start of the first line', () => {
    expect(show(null)).toEqual([[`${'一'.repeat(20)}…`, '二三。 四']])
    expect(show('My story')).toEqual([
      ['My story', `${'一'.repeat(20)}二三。 四`],
    ])
  })

  test('is searched too', () => {
    expect(show('My story', 'story 四')).toHaveLength(1)
    expect(show('My story', 'novel')).toEqual([])
  })
})

describe('a text that is too long', () => {
  test('ends with a sentence', () => {
    const sentence = `${'好'.repeat(99)}。`
    expect(cutText(sentence.repeat(50))).toHaveLength(MAX_TEXT_LENGTH)
    expect(cutText(`好${sentence.repeat(50)}`)).toHaveLength(4901)
  })

  test('is cut anywhere without punctuation, but not inside a character', () => {
    expect(cutText('好'.repeat(6000))).toHaveLength(MAX_TEXT_LENGTH)
    expect(cutText(`好${'😀'.repeat(3000)}`)).toHaveLength(MAX_TEXT_LENGTH - 1)
  })

  test('a short one only gets the same line breaks everywhere', () => {
    expect(cutText(' 好\r\n好 ')).toBe('好\n好')
  })
})

test('a search is a text from six Hanzi on', () => {
  expect(isText('万事如意')).toBe(false)
  expect(isText('我今天不去学校')).toBe(true)
  expect(isText('to study Chinese')).toBe(false)
})

test('the likely reading is replaced by the chosen one', () => {
  const words = new Map([1, 2].map((id) => [id, word(id, { charText: '长' })]))
  const token = { text: '長', wordIds: [1, 2] }
  expect(wordOf(token, words, {})!.id).toBe(1)
  expect(wordOf(token, words, { 长: 2 })!.id).toBe(2)
  expect(wordOf(token, words, { 长: 9 })!.id).toBe(1)
  expect(wordOf({ text: '!' }, words, {})).toBeUndefined()
})

describe('how much is known', () => {
  const describeWords = (...words: (ReaderWord | undefined)[]) =>
    describeText(measureText(countWords(words)))
  const known = word(1, { level: 3 })

  test('counts each occurrence', () => {
    expect(describeWords(known, known, known, word(2))).toBe(
      'You know 75% of this text',
    )
  })

  test('also counts the different words', () => {
    const counts = countWords([known, known, word(2), word(3, { level: 0 })])
    expect(measureText(counts)).toMatchObject({
      known: 2,
      distinct: { known: 1, learning: 1, new: 1 },
    })
  })

  test('says 100% only if it is true, and never 0%', () => {
    expect(describeWords(...Array(999).fill(known), word(2))).toContain('99%')
    expect(describeWords(known, undefined)).toContain('every word')
    expect(describeWords(...Array(999).fill(word(2)), known)).toContain('1%')
    expect(describeWords(word(2))).not.toContain('%')
    expect(describeWords()).toContain('no Chinese words')
  })
})

test('new words: frequent ones and those repeated in the text come first', () => {
  const rare = word(1, { rank: 8000 })
  const common = word(2, { rank: 900 })
  const repeated = word(3, { rank: 8000 })
  const counts = countWords([
    rare,
    word(4, { isKnown: true }),
    word(5, { level: 0 }),
    common,
    ...Array(4).fill(repeated),
  ])
  expect(
    findNewWords(counts).map(({ word, count }) => [word.id, count]),
  ).toEqual([
    [3, 4],
    [2, 1],
    [1, 1],
  ])
})

test('the sentence around a word', () => {
  const tokens = ['我', '来', '了', '。他', '去', '吗？\n', '好']
  const sentences = tokens.map((_, index) =>
    sentenceAt(
      tokens.map((text) => ({ text })),
      index,
    ),
  )
  expect(sentences[0]).toBe('我来了。')
  expect(sentences[4]).toBe('他去吗？')
  expect(sentences[6]).toBe('好')
})

test('closing quotes and repeated marks belong to the sentence before them', () => {
  const tokens = ['“', '好', '！？”', '他', '说', '。'].map((text) => ({
    text,
  }))
  expect(sentenceAt(tokens, 1)).toBe('“好！？”')
  expect(sentenceAt(tokens, 3)).toBe('他说。')
})

describe('lines', () => {
  const lines = (...texts: (string | [string])[]) =>
    arrangeLines(
      texts.map((text) =>
        Array.isArray(text) ? { text: text[0], wordIds: [1] } : { text },
      ),
    ).map((line) =>
      line.map((p) => `${p.before}(${p.text})${p.after}`).join(' '),
    )

  test('punctuation stays with its word', () => {
    expect(
      lines(['他'], ['说'], '：“', ['好'], '！”\n\n', ['我'], ' OK'),
    ).toEqual(['(他) (说)： “(好)！”', '', '(我) ( OK)'])
  })

  test('each part knows its token, also if it is not a word', () => {
    const parts = arrangeLines([
      { text: '“' },
      { text: '我', wordIds: [1] },
      { text: '， OK\n15 ' },
      { text: '好', wordIds: [1] },
    ]).flat()
    expect(parts.map((p) => [p.text, p.index, p.isWord])).toEqual([
      ['我', 1, true],
      [' OK', 2, false],
      ['15 ', 2, false],
      ['好', 3, true],
    ])
  })

  test('no text gets lost', () => {
    const texts: (string | [string])[] = [
      '《',
      ['书'],
      '》（',
      ['好'],
      '）\n“',
      '“',
      ['我'],
      ' “',
    ]
    const joined = lines(...texts)
      .join('\n')
      .replaceAll(/[ ()]/g, '')
    expect(joined).toBe('《书》（好）\n““我“')
  })
})

test('a sentence is found by its words, not by its punctuation', () => {
  const tokens = [
    { text: '“' },
    { text: '我', wordIds: [1] },
    { text: '，' },
    { text: '龘', pinyinText: '' },
    { text: '。' },
  ]
  expect(wordsWithin(tokens, [0, 4])).toEqual([1, 3])
  expect(wordsWithin(tokens, [4, 4])).toBeUndefined()
  expect(wordsWithin(tokens, [-1, -1])).toBeUndefined()
  // the arrows skip punctuation and stop at both ends
  expect(nextWord(tokens, 0, 1)).toBe(1)
  expect(nextWord(tokens, 4, -1)).toBe(3)
  expect(nextWord(tokens, 3, 1)).toBeUndefined()
  expect(nextWord(tokens, 1, -1)).toBeUndefined()
})

test('a stored text is used as far as it is valid', () => {
  for (const stored of [null, '', '{', '[]', '3', '{"text":5}']) {
    expect(parseSavedText(stored)).toEqual(EMPTY_TEXT)
  }
  const saved = { text: '好', readings: { 长: 5 }, position: 9, pinyin: 'all' }
  expect(parseSavedText(JSON.stringify(saved))).toEqual({
    ...EMPTY_TEXT,
    ...saved,
  } as never)
  const all = {
    ...switchText({ ...EMPTY_TEXT, id: 3, text: '好', position: 7 }, NEXT),
    sound: false,
    tones: false,
    levels: false,
    afterSentence: 'stop' as const,
    listenFirst: true,
  }
  expect(parseSavedText(JSON.stringify(all))).toEqual(all)
  expect(
    parseSavedText(
      '{"text":"好","readings":{"长":"x"},"pinyin":"?","afterSentence":"?"}',
    ),
  ).toEqual({ ...EMPTY_TEXT, text: '好' })
})

describe('searching the saved texts by pinyin', () => {
  // as the server sends it: 你好，女儿。\n她去银行。
  const text = {
    title: null,
    content: '你好，女儿。\n她去银行。',
    pinyin: 'ni3 hao3  nv3 er2   ta1 qu4 yin2 hang2 ',
  }
  const isFound = (query: string) => findTexts([text], query).length > 0

  test('finds every spelling', () => {
    for (const query of ['nihao', 'ni hao', 'nǐ hǎo', 'ni3hao3', 'NiHao'])
      expect([query, isFound(query)]).toEqual([query, true])
    for (const query of ['nver', 'nüer', 'nu:er', 'yinh', '她 yinhang'])
      expect([query, isFound(query)]).toEqual([query, true])
  })

  test('minds tones, syllables and punctuation', () => {
    for (const query of ['ni2hao3', 'nuer', 'ihao', 'ang', 'haonv', 'n'])
      expect([query, isFound(query)]).toEqual([query, false])
    expect(isFound('他 yinhang')).toBe(false)
  })

  test('shows where it is', () => {
    const long = '好'.repeat(30)
    const content = `${long}银行`
    const pinyin = [...long].map(() => 'hao3').join(' ') + ' yin2 hang2'
    const [found] = findTexts([{ title: null, content, pinyin }], 'yinhang')
    expect(found!.excerpt).toBe('…好好好好好好好好银行')
  })
})
