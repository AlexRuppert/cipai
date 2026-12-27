import { expect, test } from 'bun:test'
import { readCompact, saveCompact } from './compact-view'

function createStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
}

test('the library is compact until the user turns that off', () => {
  const storage = createStorage()
  expect(readCompact(undefined)).toBe(true)
  expect(readCompact(storage)).toBe(true)
  saveCompact(false, storage)
  expect(readCompact(storage)).toBe(false)
  saveCompact(true, storage)
  expect(readCompact(storage)).toBe(true)
})
