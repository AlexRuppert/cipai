import { describe, expect, test } from 'bun:test'
import {
  charactersOf,
  groupPieces,
  markWord,
  piecesAt,
  withPinyin,
} from './sentence-parts'

const word = (text: string, pinyin: string) => ({
  text,
  pinyin,
  entry: { pinyinText: pinyin },
})
const plain = (text: string) => ({ text, pinyin: '' })

/** "他把|书 (the book)" */
const describeGroups = (...args: Parameters<typeof groupPieces>) =>
  groupPieces(...args).map(({ before, pieces, after, meaning }) =>
    [
      `${before}${pieces.map(({ text }) => text).join('|')}${after}`,
      ...(meaning ? [meaning] : []),
    ].join(' = '),
  )

describe('the words of a sentence', () => {
  const book = { pinyinText: 'shu1' }
  const tokens = [
    { text: '好' },
    { text: '。\n“' },
    { text: '书', wordIds: [1] },
    { text: '王明', pinyinText: 'wang2ming2' },
    { text: '！”再' },
  ]

  test('are only those of this sentence, with entry or pinyin', () => {
    expect(
      piecesAt(
        tokens,
        [undefined, undefined, book, undefined, undefined],
        [3, 9],
      ),
    ).toEqual([
      plain('“'),
      { text: '书', pinyin: 'shu1', entry: book },
      { text: '王明', pinyin: 'wang2ming2' },
      plain('！”'),
    ])
  })

  test('get the pinyin of the sentence only if it is complete', () => {
    const pieces = [word('得', 'de2'), plain('，'), word('银行', 'x1')]
    const pinyins = (text: string) =>
      withPinyin(pieces, text).map(({ pinyin }) => pinyin)
    expect(pinyins('dei3, yin2hang2')).toEqual(['dei3', '', 'yin2hang2'])
    expect(pinyins('dei3, yin2')).toEqual(['de2', '', 'x1'])
  })
})

describe('the parts of a sentence', () => {
  const pieces = [
    plain('“'),
    word('他', 'ta1'),
    word('把', 'ba3'),
    word('书', 'shu1'),
    plain('，'),
    word('放在', 'fang4zai4'),
    word('桌子', 'zhuo1zi5'),
    word('上', 'shang4'),
    plain('。”'),
  ]

  test('have their words, and punctuation stays with them', () => {
    expect(
      describeGroups(pieces, [
        { text: '他', meaning: 'he' },
        { text: '把书', meaning: 'the book' },
        { text: '放在桌子上', meaning: 'put on the table' },
      ]),
    ).toEqual([
      '“他 = he',
      '把|书， = the book',
      '放在|桌子|上。” = put on the table',
    ])
  })

  test('can cut a word of the dictionary, and keep its pinyin and entry', () => {
    const groups = groupPieces(pieces, [
      { text: '放', meaning: 'put' },
      { text: '在桌子上', meaning: 'on the table' },
    ])
    expect(groups.at(-2)?.pieces).toEqual([
      { ...word('放', 'fang4'), entry: { pinyinText: 'fang4zai4' } },
    ])
    expect(groups.at(-1)?.pieces[0]).toMatchObject({
      text: '在',
      pinyin: 'zai4',
    })
  })

  test('lose no word that AI left out', () => {
    expect(
      describeGroups(pieces, [
        { text: '书', meaning: 'book' },
        { text: '桌子', meaning: 'table' },
        { text: '猫', meaning: 'not there' },
      ]),
    ).toEqual(['“他|把', '书， = book', '放在', '桌子 = table', '上。”'])
  })
})

describe('a marked word', () => {
  const marked = (texts: string[], text: string) =>
    markWord(texts.map(plain), text).map(({ text, part }) =>
      part ? `[${text}]` : text,
    )

  test('is found each time, also in several pieces', () => {
    expect(marked(['果', '子', '和', '果子'], '果子')).toEqual([
      '[果]',
      '[子]',
      '和',
      '[果子]',
    ])
  })

  test('is not marked inside a longer word, nor without Hanzi', () => {
    expect(marked(['水果', '。'], '果')).toEqual(['水果', '。'])
    expect(marked(['OK', '。'], 'OK')).toEqual(['OK', '。'])
  })
})

test('a sentence without words is shown by character', () => {
  expect(charactersOf('好，书', 'hao3')).toEqual([
    { text: '好', pinyin: 'hao3' },
    plain('，'),
    plain('书'),
  ])
})
