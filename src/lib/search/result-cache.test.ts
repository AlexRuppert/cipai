import { expect, test } from 'bun:test'
import { createResultCache } from './result-cache'

function setup() {
  let time = 0
  const loaded: string[] = []
  const cache = createResultCache<string>({
    size: 2,
    ttl: 100,
    now: () => time,
  })
  return {
    cache,
    loaded,
    wait: (ms: number) => (time += ms),
    get: (key: string) =>
      cache.get(key, async () => {
        loaded.push(key)
        return key.toUpperCase()
      }),
  }
}

test('a result is loaded once until it is too old', async () => {
  const { get, loaded, wait } = setup()
  expect(await get('a')).toBe('A')
  expect(await get('a')).toBe('A')
  expect(loaded).toEqual(['a'])
  wait(100)
  await get('a')
  expect(loaded).toEqual(['a', 'a'])
})

test('the result that was not used for longest is dropped first', async () => {
  const { get, loaded } = setup()
  for (const key of ['a', 'b', 'a', 'c', 'a', 'b']) await get(key)
  expect(loaded).toEqual(['a', 'b', 'c', 'b'])
})

test('failures and results from before a change are not kept', async () => {
  const { cache, get, loaded } = setup()
  expect(await cache.get('a', async () => null)).toBeNull()
  await get('a')
  expect(loaded).toEqual(['a'])

  const loading = Promise.withResolvers<string>()
  const running = cache.get('b', () => loading.promise)
  cache.clear()
  loading.resolve('old')
  expect(await running).toBe('old')
  expect(await get('b')).toBe('B')
})
