import { describe, expect, test } from 'bun:test'
import { toAnkiFile } from './anki'
import {
  decodeText,
  fitReadings,
  MAX_LIST_LENGTH,
  parseWordList,
  sortWords,
  toListWords,
} from './word-list'

const texts = (list: string) => parseWordList(list).words.map((w) => w.text)

describe('reading a list', () => {
  test.each([
    ['one word per line', '你好\n\n谢谢\r\n再见', ['你好', '谢谢', '再见']],
    [
      'several on a line',
      '你好，谢谢、再见 明天',
      ['你好', '谢谢', '再见', '明天'],
    ],
    [
      'numbers and bullets',
      '1. 你好\n2、谢谢\n3.再见\n- 明天。',
      ['你好', '谢谢', '再见', '明天'],
    ],
    [
      'words with letters',
      'T恤\tT-shirt\n卡拉OK karaoke\nAA制',
      ['T恤', '卡拉OK', 'AA制'],
    ],
    ['two forms', '你好/您好\tnǐ hǎo', ['你好', '您好']],
    [
      'other columns first',
      '1\thello\t你好\n2\tthanks\t谢谢',
      ['你好', '谢谢'],
    ],
    ['an example after it', '学习\txuéxí\tto study\t我学习中文。', ['学习']],
    ['two pairs on a line', '你好 hello, 谢谢 thanks', ['你好', '谢谢']],
    [
      'a proverb between tabs',
      '活到老，学到老\tnever too old',
      ['活到老，学到老'],
    ],
    ['the same word twice', '你好\n你好', ['你好']],
  ])('%s', (_, list, expected) => {
    expect(texts(list)).toEqual(expected)
  })

  test.each([
    ['你好\tnǐ hǎo\thello', ['nǐ hǎo', 'hello']],
    ['你好, nǐ hǎo, hello', ['nǐ hǎo', 'hello']],
    ['你好,"nǐ hǎo","hello, hi"', ['nǐ hǎo', 'hello', 'hi']],
    ['你好 nǐ hǎo hello', ['nǐ hǎo hello']],
    ['你好（nǐ hǎo）hello', ['nǐ hǎo hello']],
    ['你好nǐhǎo', ['nǐhǎo']],
    ['你好 = hello', ['hello']],
    ['你好/ni3 hao3/hello', ['ni3 hao3 hello']],
    ['你好 / nǐ hǎo / hello', ['nǐ hǎo hello']],
    ['hello/你好', ['hello']],
  ])('keeps what is written beside the word: %s', (line, hints) => {
    expect(parseWordList(line).words).toEqual([{ text: '你好', hints }])
  })

  test('understands files from Anki', () => {
    const file =
      '#separator:tab\n#html:true\n#deck column:1\n#tags column:4\n' +
      '中文\t<b>你好</b>&nbsp;[sound:1.mp3]\t"hello<br>""hi"""\t标签\n' +
      '中文\t"谢谢\n"\tthanks\t\n'
    expect(parseWordList(file)).toEqual({
      words: [
        { text: '你好', hints: ['hello "hi"'] },
        { text: '谢谢', hints: ['thanks'] },
      ],
      skipped: 0,
      isCut: false,
    })
  })

  test('counts lines without Chinese and survives odd ones', () => {
    expect(parseWordList('Lesson 1\n"你好\n"\n\t\t\n。。')).toEqual({
      words: [{ text: '你好', hints: [] }],
      skipped: 2,
      isCut: false,
    })
    expect(parseWordList('').words).toEqual([])
  })

  test('stays fast and says if there are too many words', () => {
    const many = Array.from({ length: 2100 }, (_, i) =>
      String.fromCodePoint(0x4e00 + i),
    )
    expect(parseWordList(many.join('\n'))).toMatchObject({ isCut: true })
    const start = performance.now()
    for (const line of ['"你\n', '<你', '…'])
      parseWordList(line.repeat(MAX_LIST_LENGTH / line.length))
    expect(performance.now() - start).toBeLessThan(4000)
  })
})

const word = (
  id: number,
  pinyinText: string,
  meaning: string,
  level: number | null = null,
) => ({ id, pinyinText, definitions: [meaning], level, isKnown: false })

describe('finding the reading', () => {
  const thing = word(1, 'dong1xi5', 'thing')
  const eastWest = word(2, 'dong1xi1', 'east and west')
  const long = word(3, 'chang2', 'long')
  const grow = word(4, 'zhang3', 'to grow')

  test.each([
    [['dōngxi thing'], [thing]],
    [['dōngxī'], [eastWest]],
    [['dong1 xi5'], [thing]],
    [['dong xi', 'a thing'], [thing]],
    [['dong xi'], [thing, eastWest]],
    [[], [thing, eastWest]],
  ])('of 东西 for %p', (hints, expected) => {
    expect(fitReadings([thing, eastWest], hints)).toEqual(expected)
  })

  test('of 长, not misled by a word that starts like pinyin', () => {
    expect(fitReadings([long, grow], ['cháng'])).toEqual([long])
    expect(fitReadings([long, grow], ['zhang'])).toEqual([grow])
    expect(fitReadings([long, grow], ['change'])).toEqual([long, grow])
  })

  test('sorts the words by what can be done with them', () => {
    const dictionary: Record<string, ReturnType<typeof word>[]> = {
      东西: [thing, eastWest],
      长: [long, { ...grow, level: 2 }],
      你好: [word(5, 'ni3hao3', 'hello')],
    }
    const { words } = parseWordList('你好\n东西\n长\n长 cháng\n外星语')
    const sort = (chosen: Record<string, number>) =>
      sortWords(words, (text) => dictionary[text] ?? [], chosen)
    const ids = (found: { id: number }[]) => found.map(({ id }) => id)

    const before = sort({})
    expect(ids(before.newWords)).toEqual([5, 3])
    expect(before.choices).toEqual([
      { text: '东西', readings: [thing, eastWest] },
    ])
    expect(ids(before.present)).toEqual([4])
    expect(before.unknown).toEqual(['外星语'])
    expect(ids(sort({ 东西: 2 }).newWords)).toEqual([5, 2, 3])
  })
})

test('files from Excel and older Chinese programs can be read', () => {
  const utf16 = new Uint8Array([0xff, 0xfe, 0x60, 0x4f, 0x7d, 0x59])
  const gbk = new Uint8Array([0xc4, 0xe3, 0xba, 0xc3])
  for (const bytes of [utf16, gbk, new TextEncoder().encode('你好')])
    expect(parseWordList(decodeText(bytes)).words[0]!.text).toBe('你好')
})

describe('the file for Anki', () => {
  const file = toAnkiFile([
    {
      charText: '东西',
      pinyinText: 'dong1xi5',
      definitions: ['thing', 'a "b" <c> & d'],
      example: { charText: '好东西', pinyinText: 'hao3', translation: 'good' },
      note: '#1\tline\nnext',
      tags: ['HSK 1', 'food'],
    },
    {
      charText: '活到老，学到老',
      pinyinText: 'huo2',
      definitions: [],
      note: null,
      tags: [],
    },
  ])

  test('has its headers and one line per word', () => {
    expect(file.split('\n')).toEqual([
      '#separator:tab',
      '#html:true',
      '#tags column:6',
      '#columns:Hanzi\tPinyin\tMeaning\tExample\tNote\tTags',
      '东西\tdōngxi\tthing; a &quot;b&quot; &lt;c&gt; &amp; d\t好东西<br>hǎo<br>good\t#1 line<br>next\tHSK_1 food',
      '活到老，学到老\thuó\t\t\t\t',
      '',
    ])
  })

  test('can be imported again', () => {
    expect(texts(file)).toEqual(['东西', '活到老，学到老'])
  })
})

describe('a list to keep', () => {
  test('has sections with headings, where words may be repeated', () => {
    const { words, skipped } = parseWordList(
      '你好\n# Lesson 1\n谢谢\n谢谢\n## 第二课 \n谢谢\n#1 再见\n#tags:none',
    )
    expect(words.map(({ text, section }) => [text, section])).toEqual([
      ['你好', undefined],
      ['谢谢', 'Lesson 1'],
      ['谢谢', '第二课'],
      ['再见', '第二课'],
    ])
    expect(skipped).toBe(0)
  })

  test('has readings only where they are sure', () => {
    const entry = (
      id: number,
      charText: string,
      pinyinText: string,
      level: number | null = null,
    ) => ({ id, charText, pinyinText, level, isKnown: false })
    const entries = {
      行: [entry(1, '行', 'hang2'), entry(2, '行', 'xing2')],
      長: [entry(3, '长', 'chang2'), entry(4, '长', 'zhang3')],
      銀行: [entry(5, '银行', 'yin2hang2')],
      了: [entry(6, '了', 'le5', 0), entry(7, '了', 'liao3')],
    }
    const { words } = parseWordList(
      '# A\n行 háng\n# B\n行\n長\n銀行\n了\n不存在',
    )
    const keep = (chosen: Record<string, number>) =>
      toListWords(
        words,
        (text) => entries[text as keyof typeof entries] ?? [],
        chosen,
      ).map(({ charText, pinyinText = '', section }) =>
        [section, charText, pinyinText].join(' '),
      )
    expect(keep({})).toEqual([
      'A 行 hang2',
      'B 行 ',
      'B 长 ',
      'B 银行 yin2hang2',
      'B 了 le5',
      'B 不存在 ',
    ])
    // the choice does not change a word whose pinyin is in the list
    expect(keep({ 行: 2, 長: 4 }).slice(0, 3)).toEqual([
      'A 行 hang2',
      'B 行 xing2',
      'B 长 zhang3',
    ])
  })
})
