import { expect, test } from 'bun:test'
import { areAlike, shareMeaning } from './synonyms'

test('finds words with a meaning in common', () => {
  const help = ['assistance', 'aid', 'to help', 'to assist']
  expect(shareMeaning(help, ['to help', 'to lend a hand'])).toBeTrue()
  expect(shareMeaning(['happy', 'glad'], ['to feel happy'])).toBeTrue()
  expect(
    shareMeaning(['doctor (of medicine)'], ['physician; doctor']),
  ).toBeTrue()
  expect(shareMeaning(['to buy'], ['to sell'])).toBeFalse()
})

test('ignores what is no meaning', () => {
  expect(
    shareMeaning(['table', 'CL:張|张[zhang1]'], ['chair', 'CL:張|张[zhang1]']),
  ).toBeFalse()
  expect(
    shareMeaning(
      ['tea', 'Taiwan pr. [chā]; old'],
      ['aged', 'used in 茶几[chá jī]; old'],
    ),
  ).toBeFalse()
  expect(shareMeaning([], [])).toBeFalse()
})

test('knows words of grammar that may replace each other', () => {
  expect(areAlike('和', '跟')).toBeTrue()
  expect(areAlike('和', '把')).toBeFalse()
})
