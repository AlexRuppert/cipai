import { expect, test } from 'bun:test'
import { describeRemoval, describeReset } from './bulk-texts'

const examples = ['狐狸', '松鼠']

test('a removal names the words, what is lost, and what is not shown', () => {
  const { title, description, confirmLabel } = describeRemoval(
    { total: 12, examples, withProgress: 8, withNote: 1 },
    5,
  )
  expect(title).toBe('Remove 12 words?')
  expect(confirmLabel).toBe('Remove 12 words')
  expect(description).toBe(
    '狐狸, 松鼠 and 10 more leave your library. 5 of them are not shown now. You lose the progress of 8 words and 1 note. This cannot be undone. The dictionary keeps the words.',
  )
})

test('nothing is said to be lost if there is nothing', () => {
  const words = { total: 2, examples, withProgress: 0, withNote: 0 }
  expect(describeRemoval(words, 0).description).toBe(
    '狐狸 and 松鼠 leave your library. This cannot be undone. The dictionary keeps the words.',
  )
})

test('a reset counts only words with progress', () => {
  const { title, description } = describeReset(
    { total: 2, examples, withProgress: 1, withNote: 1 },
    0,
  )
  expect(title).toBe('Reset 1 word?')
  expect(description).toStartWith(
    'You selected 狐狸 and 松鼠. 1 word of them has progress.',
  )
})
