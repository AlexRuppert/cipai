import { expect, test } from 'bun:test'
import { comparisonKey, isSelected, toggleWord } from './word-selection'

const word = (charText: string, pinyinText = 'x1') => ({ charText, pinyinText })

test('selects up to four words and takes them back', () => {
  let words = ['一', '二', '三', '四'].reduce(
    (all, text) => toggleWord(all, word(text))!,
    [] as ReturnType<typeof word>[],
  )
  expect(words).toHaveLength(4)
  expect(toggleWord(words, word('五'))).toBeNull()
  words = toggleWord(words, word('二'))!
  expect(words.map(({ charText }) => charText)).toEqual(['一', '三', '四'])
  expect(isSelected(words, word('一'))).toBe(true)
  expect(isSelected(words, word('一', 'x2'))).toBe(false)
})

test('a comparison is the same in any order, but not with other readings', () => {
  const key = comparisonKey([word('长', 'chang2'), word('高')])
  expect(comparisonKey([word('高'), word('长', 'chang2')])).toBe(key)
  expect(comparisonKey([word('高'), word('长', 'zhang3')])).not.toBe(key)
})
