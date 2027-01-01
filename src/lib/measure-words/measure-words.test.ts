import levels from '@/assets/data/hsk/levels.json'
import { expect, test } from 'bun:test'
import { tokenizePinyin } from '../dictionary/pinyin'
import { MEASURE_WORDS } from './measure-words'

const TEXTS = MEASURE_WORDS.map(({ text }) => text)
const NOUNS = MEASURE_WORDS.flatMap(({ nouns }) => nouns)

test('no measure word and no noun is there twice', () => {
  expect(new Set(TEXTS).size).toBe(TEXTS.length)
  const nouns = NOUNS.map(({ text }) => text)
  expect(nouns.filter((text, i) => nouns.indexOf(text) !== i)).toEqual([])
})

test('each has an idea and at least four nouns', () => {
  expect(
    MEASURE_WORDS.filter(({ idea, nouns }) => !idea || nouns.length < 4),
  ).toEqual([])
})

test('the nouns are official words with this reading, and have a meaning', () => {
  const official = new Set(Object.values(levels).flat())
  expect(
    NOUNS.filter(
      ({ text, pinyin, meaning }) =>
        !official.has(`${text} ${pinyin}`) ||
        !meaning ||
        tokenizePinyin(pinyin).length !== text.length,
    ),
  ).toEqual([])
})

test('only other measure words of the training are named', () => {
  const wrong = MEASURE_WORDS.flatMap(({ text, alike = '', nouns }) =>
    [alike, ...nouns.map(({ also }) => also)].filter((named) =>
      [...named].some((one) => one === text || !TEXTS.includes(one)),
    ),
  )
  expect(wrong).toEqual([])
})
