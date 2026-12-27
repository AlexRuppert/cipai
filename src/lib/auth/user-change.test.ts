import { expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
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

test('signing in loads every store that has to forget something on the device', async () => {
  const stores = join(import.meta.dir, '../../stores')
  const login = await Bun.file(
    join(import.meta.dir, '../../views/Login.svelte'),
  ).text()
  for (const file of readdirSync(stores)) {
    const code = await Bun.file(join(stores, file)).text()
    if (!code.includes('localStorage') || !code.includes('onOtherUser('))
      continue
    // a store that is not loaded cannot forget, and shows the old data later
    expect(login).toContain(`import '@/stores/${file.replace(/\.ts$/, '')}'`)
  }
})
