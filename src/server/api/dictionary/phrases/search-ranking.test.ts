import { expect, test } from 'bun:test'
import { removePinyinToneMarks } from '@/lib/dictionary/pinyin'
import { rankMatches, singularOf } from './search-ranking'

/** As in the database for words that are not in the syllabus. */
const NO_LEVEL = 999_999

// word, pinyin, rank and definitions as in the dictionary, which are separated by " / "
const readWords = (lines: string, hsk = 1) =>
  lines
    .trim()
    .split('\n')
    .map((line) => {
      const [charText, pinyinText, rank, ...rest] = line.split(' ')
      return {
        charText,
        pinyinText,
        pinyinTextNoTones: removePinyinToneMarks(pinyinText)!,
        rank: Number(rank),
        hsk,
        definitions: rest.join(' ').split(' / '),
      }
    })

const WORDS = readWords(`
的 de5 1 of
的 di4 1005 aim / clear
我 wo3 2 I / me / my
你 ni3 3 you (informal, as opposed to courteous 您[nín])
是 shi4 5 is / are / am / yes / to be
他 ta1 8 he or him / (used for either sex when the sex is unknown)
有 you3 9 to have / there is / there are / to exist / to be
好 hao3 12 good / well / proper / good to / easy to / very / so / (suffix) / close / intimate / (after a personal pronoun) hello
和 he2 14 and / together with / with / sum / union / peace
会 hui4 16 can / to be able to / to meet
什么 shen2me5 23 what? / something / anything
去 qu4 33 to go / to go to (a place) / last
用 yong4 77 to use / to employ / to have to / to eat or drink / expense or outlay
到 dao4 29 to (a place) / until (a time) / up to / to go / to arrive
时间 shi2jian1 120 time / period
为什么 wei4shen2me5 121 why? / for what reason?
吃 chi1 137 to eat / to consume / to eat at (a cafeteria etc)
喝 he1 346 to drink
学生 xue2sheng5 400 student / schoolchild
找 zhao3 115 to try to find / to look for
持 chi2 2500 to hold / to grasp
何 he2 1963 what / how / why / which / carry / surname He
学 xue2 497 to learn / to study
老师 lao3shi1 818 teacher
师 shi1 1540 teacher / master / expert
你好 ni3hao3 2771 hello / hi
什 shen2 9000 what
那 nuo2 30000 (archaic) many / beautiful / how
美丽 mei3li4 1100 beautiful
饮料 yin3liao4 3543 drink / beverage
离 chi1 60000 mythical beast (archaic)
鞋 xie2 1253 shoe
单鞋 dan1xie2 999999 unpadded shoes
新 xin1 300 new / newly
新闻 xin1wen2 1900 news / CL:条[tiao2]
囍 xi3 999999 variant of 喜[xi3] / double happiness
喜 xi3 5000 to like / to enjoy / happy
`)

test.each([
  // the usual word and reading come before rare ones
  ['de', '的 de5'],
  ['的', '的 de5'],
  ['chi', '吃 chi1'],
  ['shi', '是 shi4'],
  ['xi3', '喜 xi3'],
  // typed Hanzi come first, even if a word that starts with them is far more frequent
  ['什', '什 shen2'],
  ['什么', '什么 shen2me5'],
  ['nihao', '你好 ni3hao3'],
  ['nǐ hǎo', '你好 ni3hao3'],
  // the whole meaning counts more than a part of one
  ['to eat', '吃 chi1'],
  ['eat', '吃 chi1'],
  ['go', '去 qu4'],
  ['drink', '喝 he1'],
  // capitals, notes and punctuation do not matter
  ['i', '我 wo3'],
  ['why', '为什么 wei4shen2me5'],
  ['what', '什么 shen2me5'],
  ['you', '你 ni3'],
  // a main meaning counts more than a late one
  ['hello', '你好 ni3hao3'],
  ['beautiful', '美丽 mei3li4'],
  ['teacher', '老师 lao3shi1'],
  // entries have the singular, unless the plural is a word of its own
  ['shoes', '鞋 xie2'],
  ['news', '新闻 xin1wen2'],
])('%s finds %s first', (query, expected) => {
  const [first] = rankMatches(WORDS, query)
  expect(`${first.charText} ${first.pinyinText}`).toBe(expected)
})

test.each([
  ['shoes', 'shoe'],
  ['Running shoes', 'running shoe'],
  ['cities', 'city'],
  ['boxes', 'box'],
  ['glasses', 'glass'],
  ['apples', 'apple'],
  ['this', null],
  ['his', null],
  ['bus', null],
  ['glass', null],
  ['shoe', null],
  ['鞋', null],
])('the singular of %s is %p', (query, expected) => {
  expect(singularOf(query)).toBe(expected)
})

test('a query that is pinyin and English finds both', () => {
  const found = rankMatches(WORDS, 'he').slice(0, 3)
  expect(found.map(({ charText }) => charText).sort()).toEqual(
    ['和', '喝', '他'].sort(),
  )
})

test('a syllable with a tone counts as a whole', () => {
  const found = rankMatches(WORDS, 'hao3').map(({ charText }) => charText)
  expect(found.slice(0, 2)).toEqual(['好', '你好'])
  expect(found.indexOf('找')).toBeGreaterThan(1)
})

test('each translation of a meaning counts by itself', () => {
  const words = readWords(`
谈 tan2 420 to speak / to talk
说 shuo1 11 to speak; to talk; to say / theory; doctrine
飞机场 fei1ji1chang3 9000 airport
机场 ji1chang3 1500 airport; airfield; aerodrome (small)
表 biao3 900 table; list / watch
桌子 zhuo1zi5 1400 table; desk
玻璃 bo1li5 1200 glass / (coll.) nylon
`)
  const firstFor = (query: string) => rankMatches(words, query)[0]!.charText
  expect(firstFor('speak')).toBe('说')
  expect(firstFor('to talk')).toBe('说')
  expect(firstFor('airport')).toBe('机场')
  expect(firstFor('desk')).toBe('桌子')
  // a semicolon in brackets does not end a translation
  expect(firstFor('aerodrome')).toBe('机场')
})

test('a character that is no word by itself comes after the words with it', () => {
  const words = [
    ...readWords('春 chun1 2103 spring (season) / life', NO_LEVEL),
    ...readWords('春天 chun1tian1 4460 spring (season)'),
    ...readWords('书 shu1 282 book'),
    ...readWords('书本 shu1ben3 500 book'),
  ]
  const find = (query: string) =>
    rankMatches(words, query).map(({ charText }) => charText)
  expect(find('spring').slice(0, 2)).toEqual(['春天', '春'])
  expect(find('book').slice(0, 2)).toEqual(['书', '书本'])
  expect(find('春')[0]).toBe('春')
})

test('a typed border between syllables counts', () => {
  const words = readWords(`
先 xian1 150 first
线 xian4 700 thread
西安 xi1an1 9000 Xi'an, a city
方案 fang1an4 1800 plan
反感 fan3gan3 6000 to dislike
`)
  const firstFor = (query: string) => rankMatches(words, query)[0]!.charText
  expect(firstFor('xian')).toBe('先')
  for (const query of ["xi'an", 'xi’an', 'xi an', 'Xi An'])
    expect(firstFor(query)).toBe('西安')
  expect(firstFor('fan gan')).toBe('反感')
  expect(firstFor("fang'an")).toBe('方案')
})

test('a word without definitions can be ranked', () => {
  const word = { ...WORDS[0], definitions: [] }
  expect(rankMatches([word], 'of')).toEqual([word])
})
