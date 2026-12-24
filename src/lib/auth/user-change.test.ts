import { expect, test } from 'bun:test'
import { onOtherUser, rememberUser } from './user-change'

test('only another user makes the device forget', () => {
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
  let count = 0
  onOtherUser(() => count++)

  rememberUser('Anna', storage) // unknown who was here before
  rememberUser(' anna ', storage)
  expect(count).toBe(0)
  rememberUser('ben', storage)
  expect(count).toBe(1)
  rememberUser('ben', storage)
  expect(count).toBe(1)
  rememberUser('anna', storage)
  expect(count).toBe(2)
})
