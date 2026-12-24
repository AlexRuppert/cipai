import { describe, expect, test } from 'bun:test'
import { findCandidates, splitText, type FoundWord } from './split-text'

// words with their real places by frequency; readings of the same characters repeat
const DICTIONARY = `
你 ni3 8|好 hao3 30|你好 ni3hao3 4500|我 wo3 2|他 ta1 9|是 shi4 5|的 de5 1|了 le5 4|了 liao3 238|在 zai4 10|不 bu4 3|来 lai2 20
很 hen3 30|太 tai4 60|也 ye3 40|这 zhe4 7|这个 zhe4ge5 80|个 ge4 15|人 ren2 25|个人 ge4ren2 500|两 liang3 100|三 san1 150
一 yi1 6|说 shuo1 17|走 zou3 86|去 qu4 21|看 kan4 47|写 xie3 298|本 ben3 200|书 shu1 250|家 jia1 90
研究 yan2jiu1 700|研究生 yan2jiu1sheng1 5000|生命 sheng1ming4 600|命 ming4 900|起源 qi3yuan2 6000
北京 bei3jing1 500|大学 da4xue2 600|北京大学 bei3jing1da4xue2 9000|学 xue2 400|大 da4 59|学习 xue2xi2 900
得 de5 66|得 de2 236|得 dei3 585|长 zhang3 397|长 chang2 693|跑 pao3 402|快 kuai4 200|头发 tou2fa5 1500|发 fa1 350
还 hai2 36|还 huan2 43990|钱 qian2 300|只 zhi3 92|只 zhi1 383|猫 mao1 2000|行 xing2 210|行 hang2 2797
李 li3 2099|王 wang2 944|张 zhang1 297|小 xiao3 96|明 ming2 1360|伟 wei3 8212|桌子 zhuo1zi5 1800
卡拉 ka3la1 60000|卡拉OK ka3la1ok5 999999|T恤 txu4 999999|哈利·波特 ha1li4bo1te4 999999|着 zhe5 40|著名 zhu4ming2 1900|干 gan4 205|干净 gan1jing4 1700|什么 shen2me5 23
`
  .trim()
  .split(/[|\n]/)
  .map((line, id): FoundWord => {
    const [charText = '', pinyinText = '', rank] = line.split(' ')
    return { id, charText, pinyinText, rank: Number(rank) }
  })
const byCharacters = Map.groupBy(DICTIONARY, ({ charText }) => charText)

/** `他/ta1 说/shuo1`; `[李小明]` is a name and `<x>` not a word. */
function read(text: string) {
  const tokens = splitText(findCandidates(text), byCharacters)
  expect(tokens.map((token) => token.text).join('')).toBe(text)
  return tokens
}
const words = (text: string) =>
  read(text)
    .map((token) => token.text)
    .join(' ')
const reading = (text: string, of: string) => {
  const token = read(text).find((item) => item.text === of)
  return DICTIONARY[token!.wordIds![0]!]!.pinyinText
}

describe('cutting a text into words', () => {
  test.each([
    ['我在北京大学学习', '我 在 北京大学 学习'],
    ['研究生命的起源', '研究 生命 的 起源'],
    ['两个人', '两 个 人'],
    ['这个人', '这个 人'],
    ['个人', '个人'],
    ['你好', '你好'],
  ])('%s', (text, expected) => expect(words(text)).toBe(expected))

  test('keeps letters, numbers, lines and punctuation', () => {
    expect(words('他说：“OK！”\n\n我去卡拉OK 3.5 😀')).toBe(
      '他 说 ：“OK！”\n\n 我 去 卡拉OK  3.5 😀',
    )
    expect(words('一本T恤')).toBe('一 本 T恤')
    expect(words('我看哈利·波特')).toBe('我 看 哈利·波特')
  })

  test('finds words in traditional characters', () => {
    expect(words('頭髮很長')).toBe('頭髮 很 長')
    expect(reading('頭髮很長', '長')).toBe('chang2')
    expect(words('看著著名的書')).toBe('看 著 著名 的 書')
    expect(words('甚麼書很乾淨')).toBe('甚麼 書 很 乾淨')
  })

  test('marks Hanzi that are in no dictionary', () => {
    expect(read('我龘龘看')[1]).toEqual({ text: '龘龘', pinyinText: '' })
  })

  test('an empty dictionary and an empty text are fine', () => {
    expect(splitText(findCandidates('我看'), new Map())).toEqual([
      { text: '我看', pinyinText: '' },
    ])
    expect(read('')).toEqual([])
  })
})

describe('names', () => {
  test.each([
    ['他是李小明', '李小明', 'li3xiao3ming2'],
    ['王伟来了', '王伟', 'wang2wei3'],
  ])('%s', (text, name, pinyinText) => {
    expect(read(text)).toContainEqual({ text: name, pinyinText })
  })

  test.each(['王说', '一张小桌子', '李不来', '王'])('none in %s', (text) => {
    expect(read(text).every(({ wordIds }) => wordIds)).toBe(true)
  })
})

describe('the likely reading', () => {
  test.each([
    ['我得走了', '得', 'dei3'],
    ['跑得很快', '得', 'de5'],
    ['头发很长', '长', 'chang2'],
    ['还钱', '还', 'huan2'],
    ['还在看', '还', 'hai2'],
    ['三只猫', '只', 'zhi1'],
    ['只看猫', '只', 'zhi3'],
    ['来不了', '了', 'liao3'],
    ['他来了', '了', 'le5'],
  ])('%s', (text, word, pinyin) => expect(reading(text, word)).toBe(pinyin))

  test('comes first, the others after it', () => {
    const token = read('我得走').find(({ text }) => text === '得')
    expect(token!.wordIds).toHaveLength(3)
  })
})
