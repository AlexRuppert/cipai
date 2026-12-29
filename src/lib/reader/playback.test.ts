import { expect, test } from 'bun:test'
import { sentencesWith } from './helped-text'
import { nextSpoken, partsOf, stepsFor } from './playback'

/** "他|把|书" are the words; the parts of AI, if any, are separate. */
function cut(words: string, parts?: string[]) {
  const text = words.replaceAll('|', '')
  const explanation = {
    translation: 'x',
    ...(parts && {
      parts: parts.map((part) => ({ text: part, meaning: 'x' })),
    }),
  }
  const [sentence] = sentencesWith(text, new Map([[text, explanation]]))
  return partsOf(sentence!, words.split('|')).map((range) =>
    text.slice(...range),
  )
}

test('a sentence is cut at punctuation and between groups of words', () => {
  expect(cut('他|把|杯子|放|在|桌子|上|，|就|走|了|。')).toEqual([
    '他把杯子',
    '放在桌子上，',
    '就走了。',
  ])
  expect(cut('他|说|：“|好|！')).toEqual(['他说：', '“好！'])
  expect(cut('好|。')).toEqual(['好。'])
})

test('the parts of AI stay whole, and short ones are joined', () => {
  expect(
    cut('他|把|垃圾|放|在|门口|，|然后|走|了|。', [
      '他',
      '把垃圾',
      '放在门口',
      '然后',
      '走了',
    ]),
  ).toEqual(['他把垃圾', '放在门口，', '然后走了。'])
})

test('nothing is lost between the parts', () => {
  const words =
    '昨天|晚上|我|和|朋友|一起|去|了|一|家|新|开|的|餐厅|吃饭|，|味道|非常|好|！'
  expect(cut(words).join('')).toBe(words.replaceAll('|', ''))
  expect(cut(words, ['昨天晚上', '餐厅']).join('')).toBe(
    words.replaceAll('|', ''),
  )
})

test('the whole sentence follows its parts', () => {
  const [sentence] = sentencesWith('他来了，我走了。', new Map())
  const words = ['他', '来', '了', '，', '我', '走', '了', '。']
  const steps = (pauses: boolean, parts: boolean) =>
    stepsFor(sentence!, words, { slow: false, pauses, parts }).map(
      ({ range, hasPause }) => [...range, hasPause],
    )
  expect(steps(false, false)).toEqual([[0, 8, false]])
  expect(steps(true, false)).toEqual([[0, 8, true]])
  expect(steps(false, true)).toEqual([
    [0, 4, true],
    [4, 8, true],
    [0, 8, false],
  ])
})

test('what is not Chinese is skipped', () => {
  const sentences = ['好。', '***', '走。'].map((text) => ({ text }))
  expect(nextSpoken(sentences, -1, 1)).toBe(0)
  expect(nextSpoken(sentences, 0, 1)).toBe(2)
  expect(nextSpoken(sentences, 2, -1)).toBe(0)
  expect(nextSpoken(sentences, 2, 1)).toBeUndefined()
})
