import { expect, test } from 'bun:test'
import { parseSuggestedWords, suggestedWordsRequest } from './parseSuggestedWords'

const tripe = { charText: '毛肚', pinyinText: 'mao2du3', meaning: 'beef tripe' }
const answer = (...words: unknown[]) => ({ title: ' Hotpot ', words })

test('the request has the situation, the level and what was shown before', () => {
  const material = { known: ['吃', '好'], knownCharacters: 2 }
  expect(suggestedWordsRequest(' hotpot ', material)).toEqual({
    situation: 'hotpot',
    level: 'beginner',
    known: '吃 好',
  })
  expect(suggestedWordsRequest('hotpot', material, [tripe]).not).toBe('毛肚')
})

test('words get their pinyin in the normal form', () => {
  expect(
    parseSuggestedWords(answer(['毛肚', 'mao2 du3', ' beef tripe '])),
  ).toEqual({ title: 'Hotpot', words: [tripe] })
})

test('unusable, repeated and known suggestions are dropped', () => {
  const { words } = parseSuggestedWords(
    answer(
      ['毛肚', 'mao2du3', 'beef tripe'],
      ['锅底', 'guo1di3', 'soup base'],
      ['锅底', 'guo1di3', 'soup base'],
      ['蘸料', 'zhan4', 'one syllable is missing'],
      ['香油', 'xiang1you2'],
      ['我们有四个人要吃饭', 'wo3men5you3si4ge5ren2yao4chi1fan4', 'a sentence'],
      '辣',
    ),
    [tripe],
  )
  expect(words.map(({ charText }) => charText)).toEqual(['锅底'])
})

test('no words are an answer, but nothing usable is not', () => {
  expect(parseSuggestedWords({ title: '', words: [] }).words).toEqual([])
  const same = answer(['毛肚', 'mao2du3', 'beef tripe'])
  expect(parseSuggestedWords(same, [tripe]).words).toEqual([])
  for (const bad of [null, [], {}, answer(['hotpot', 'huo3guo1', 'hotpot'])])
    expect(() => parseSuggestedWords(bad)).toThrow('unexpected format')
})
