import { describe, expect, test } from 'bun:test'
import { addCorrection, correctPhrase, type Corrections } from './corrections'
import {
  cleanCorrection,
  contentOf,
  findChanges,
  findProblem,
  LIMITS,
  mergeContents,
  toEditablePinyin,
  type EntryContent,
} from './entry-content'

const example = { charText: '你好。', pinyinText: 'ni3hao3', translation: 'Hi' }
const old: EntryContent = {
  definitions: ['cat'],
  measureWord: '个',
  example,
}

test('contents are cleaned and only given fields are kept', () => {
  expect(
    cleanCorrection({
      definitions: [' a  b ', '', 'a b', 'c'],
      measureWord: ' ',
    }),
  ).toEqual({ definitions: ['a b', 'c'], measureWord: null })
  expect(
    cleanCorrection({
      example: { charText: ' ', pinyinText: '', translation: '' },
    }),
  ).toEqual({ example: null })
  expect(
    cleanCorrection({ example: { ...example, pinyinText: 'nǐ hǎo.' } }),
  ).toEqual({ example })
})

test('problems are found', () => {
  expect(findProblem(old)).toBeNull()
  expect(findProblem({ measureWord: null, example: null })).toBeNull()
  for (const changes of [
    { definitions: [] },
    { definitions: ['x'.repeat(LIMITS.definition + 1)] },
    { definitions: Array.from({ length: LIMITS.definitions + 1 }, String) },
    { measureWord: '个'.repeat(LIMITS.measureWord + 1) },
    { example: { ...example, pinyinText: '' } },
    { example: { ...example, translation: '' } },
    { example: { ...example, charText: '好'.repeat(LIMITS.sentence + 1) } },
  ]) {
    expect(findProblem(changes)).toBeString()
  }
})

test.each(['ni3hao3', 'zhe4shi4shen2me5', 'nv3er2', 'yi1dianr3', '', 'xx'])(
  'the pinyin %j can be edited without changing it',
  (pinyinText) => {
    const editable = toEditablePinyin(pinyinText)
    const { example } = contentOf({
      example: { charText: 'x', pinyinText: editable, translation: 'x' },
    })
    expect(example?.pinyinText).toBe(pinyinText === 'xx' ? 'xx5' : pinyinText)
  },
)

describe('two people correct the same entry', () => {
  const mine = { ...old, definitions: ['tomcat'] }

  test('in different fields: both are kept', () => {
    const theirs = { ...old, measureWord: '只' }
    expect(findChanges(old, mine)).toEqual({ definitions: ['tomcat'] })
    expect(mergeContents(old, mine, theirs)).toEqual({
      merged: { ...mine, measureWord: '只' },
      conflicts: [],
    })
  })

  test('in the same field: mine stays, and it is a conflict unless equal', () => {
    const theirs = { ...old, definitions: ['a cat'] }
    expect(mergeContents(old, mine, theirs)).toEqual({
      merged: mine,
      conflicts: ['definitions'],
    })
    expect(mergeContents(old, mine, mine).conflicts).toEqual([])
  })
})

describe('entries that were loaded before a correction', () => {
  const phrase = (content: EntryContent) => ({
    key: 'k',
    ...content,
    example: content.example ?? undefined,
    segments: [{ key: 'part', definitions: ['x'], order: 0 }],
  })
  const next: EntryContent = {
    definitions: ['tomcat'],
    measureWord: '只',
    example: null,
  }
  const none: Corrections = new Map()

  test('show it, also as a part, but later contents are left alone', () => {
    let corrections = addCorrection(none, 'k', old, next)
    const shown = correctPhrase(corrections, phrase(old))
    expect(contentOf(shown)).toEqual(next)
    const later = { ...old, definitions: ['by somebody else'] }
    expect(contentOf(correctPhrase(corrections, phrase(later)))).toEqual(later)

    const part = contentOf({ definitions: ['x'] })
    corrections = addCorrection(corrections, 'part', part, next)
    const [segment] = correctPhrase(corrections, phrase(old)).segments
    expect(segment).toMatchObject({ definitions: ['tomcat'], order: 0 })
  })

  test('follow several corrections, and one that is taken back', () => {
    const twice = addCorrection(
      addCorrection(none, 'k', old, next),
      'k',
      next,
      { ...next, measureWord: null },
    )
    for (const content of [old, next]) {
      expect(correctPhrase(twice, phrase(content)).measureWord).toBeNull()
    }
    const back = addCorrection(
      addCorrection(none, 'k', old, next),
      'k',
      next,
      old,
    )
    expect(contentOf(correctPhrase(back, phrase(next)))).toEqual(old)
    expect(contentOf(correctPhrase(back, phrase(old)))).toEqual(old)
  })
})
