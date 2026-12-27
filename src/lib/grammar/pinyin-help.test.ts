import { expect, test } from 'bun:test'
import { KNOWN_LEVEL } from '../flashcard/knowledge'
import { needsPinyin } from './pinyin-help'

const known = { level: KNOWN_LEVEL, isKnown: false }
const learning = { level: 0, isKnown: false }
const unknown = { level: null, isKnown: false }

test('pinyin is for all words or for none', () => {
  expect(needsPinyin('all', '我', known, 'ready')).toBeTrue()
  expect(needsPinyin('none', '狐狸', unknown, 'ready')).toBeFalse()
})

test('or only for words that the user does not know', () => {
  const needs = (
    entry: Parameters<typeof needsPinyin>[2],
    state: Parameters<typeof needsPinyin>[3] = 'ready',
  ) => needsPinyin('unknown', '狐狸', entry, state)
  expect(needs(known)).toBeFalse()
  expect(needs({ level: null, isKnown: true })).toBeFalse()
  expect(needs(learning)).toBeTrue()
  expect(needs(unknown)).toBeTrue()
  // not in the dictionary, or the words could not be loaded
  expect(needs(undefined)).toBeTrue()
  expect(needs(undefined, 'failed')).toBeTrue()
  expect(needs(undefined, 'loading')).toBeFalse()
  expect(needsPinyin('unknown', '我', unknown, 'ready')).toBeFalse()
})
