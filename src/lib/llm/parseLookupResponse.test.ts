import { describe, expect, test } from 'bun:test'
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
