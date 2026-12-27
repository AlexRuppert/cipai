import { describe, expect, test } from 'bun:test'
import { LIMITS } from '@/lib/dictionary/entry-content'
import { parseLookupResponse } from './parseLookupResponse'

const entry = {
  charText: '猫',
  pinyinToneNumbersText: 'mao1',
  definitions: ['cat'],
  pos: 'noun',
}

describe('parseLookupResponse', () => {
  test('accepts an array of results or a single result', () => {
    const result = { input: 'cat', entries: [entry] }
    expect(parseLookupResponse([result])[0].entries[0]).toMatchObject(entry)
    expect(parseLookupResponse(result)).toEqual(parseLookupResponse([result]))
  })

  test('accepts "no equivalent found"', () => {
    expect(parseLookupResponse([{ input: 'asdf', entries: [] }])).toEqual([
      { input: 'asdf', entries: [] },
    ])
    expect(parseLookupResponse([])).toEqual([])
  })

  test('drops unusable entries but keeps the rest', () => {
    const [result] = parseLookupResponse([
      { input: 'x', entries: [{ ...entry, definitions: [] }, null, entry] },
    ])
    expect(result.entries).toHaveLength(1)
  })

  test('drops malformed optional fields', () => {
    const [result] = parseLookupResponse({
      input: 'x',
      entries: [{ ...entry, pos: 'nonsense', example: 'text', measureWord: 3 }],
    })
    expect(result.entries[0].pos).toBeUndefined()
    expect(result.entries[0].example).toBeUndefined()
    expect(result.entries[0].measureWord).toBeUndefined()
  })

  // otherwise the server refuses everything that is saved together
  test('drops what is too long for the dictionary', () => {
    const long = 'a'.repeat(LIMITS.pinyin + 1)
    const example = {
      sentence: '猫。',
      pinyinToneNumbersText: 'mao1',
      translation: 'A cat.',
    }
    const parse = (changes: object) =>
      parseLookupResponse({
        input: 'x',
        entries: [entry, { ...entry, ...changes }],
      })[0].entries[1]

    expect(parse({ charText: long })).toBeUndefined()
    expect(parse({ pinyinToneNumbersText: long })).toBeUndefined()
    expect(parse({ definitions: [long] })).toBeUndefined()
    expect(parse({ definitions: [long, 'cat'] }).definitions).toEqual(['cat'])
    const many = Array(LIMITS.definitions + 1).fill('cat')
    expect(parse({ definitions: many }).definitions).toHaveLength(LIMITS.definitions)
    expect(parse({ measureWord: long }).measureWord).toBeUndefined()
    expect(parse({ example }).example).toEqual(example)
    for (const field of Object.keys(example))
      expect(parse({ example: { ...example, [field]: long } }).example).toBeUndefined()
    const segments = Array(LIMITS.segments + 1).fill(entry)
    expect(parse({ segments }).segments).toEqual([])
  })

  test('never keeps only some of the segments', () => {
    const [result] = parseLookupResponse({
      input: 'x',
      entries: [{ ...entry, segments: [entry, { charText: '?' }] }],
    })
    expect(result.entries[0].segments).toEqual([])
  })

  test.each([null, 'text', {}, [{ results: [] }], [{ entries: [{}] }]])(
    'rejects %j',
    (response) => {
      expect(() => parseLookupResponse(response)).toThrow('unexpected format')
    },
  )
})
