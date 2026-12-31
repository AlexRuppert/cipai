import levels from '@/assets/data/hsk/levels.json'
import { isInFonts } from '@/lib/characters/parts'
import { tokenizePinyin } from '@/lib/dictionary/pinyin'
import { expect, test } from 'bun:test'
import examples from './examples.json'

const hanzi = (text: string) => text.match(/\p{Script=Han}/gu) ?? []

test('each word of HSK 1 to 4 has a sentence with its reading', () => {
  const wrong = Object.entries(examples).flatMap(([word, texts]) => {
    const [charText = '', reading] = word.split(' ')
    const [sentence = '', pinyin = '', translation] = texts
    const start = hanzi(sentence.slice(0, sentence.indexOf(charText))).length
    const syllables = tokenizePinyin(pinyin)
    const own = syllables.slice(start, start + charText.length).join('')
    const isRight =
      texts.length === 3 &&
      translation &&
      sentence.includes(charText) &&
      /^[\p{Script=Han}，、；：。？！]+[。？！]$/u.test(sentence) &&
      hanzi(sentence).every(isInFonts) &&
      syllables.length === hanzi(sentence).length &&
      own === reading
    return isRight ? [] : [`${word}: ${texts.join(' / ')}`]
  })
  expect(wrong).toEqual([])
  const words = [1, 2, 3, 4].flatMap(
    (level) => levels[`${level}` as keyof typeof levels],
  )
  expect(
    new Set(words).symmetricDifference(new Set(Object.keys(examples))),
  ).toEqual(new Set())
})

test('no sentence is used twice', () => {
  const sentences = Object.values(examples).map(([sentence]) => sentence)
  expect(sentences.length).toBe(new Set(sentences).size)
})
