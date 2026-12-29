import { afterAll, beforeEach, expect, mock, test } from 'bun:test'

const sum = (bytes: Uint8Array) =>
  new Bun.CryptoHasher('sha256').update(bytes).digest('hex')
const ORIGIN = 'https://voice.example/'
const model = Uint8Array.from({ length: 10 }, (_, i) => i)
const tokenizer = new TextEncoder().encode('{"model":{"vocab":{"a":1}}}')
const style = new Uint8Array(new Float32Array([0.5]).buffer)

mock.module('./model', () => ({
  RETRY_MS: 1,
  CACHE_PREFIX: 'natural-voice-',
  CACHE_NAME: 'natural-voice-new',
  MODEL_PARTS: [0, 4, 8].map((from) => {
    const to = Math.min(from + 4, 10)
    return {
      url: `${ORIGIN}model`,
      range: { from, to },
      size: to - from,
      sha256: sum(model.slice(from, to)),
    }
  }),
  TOKENIZER: {
    url: `${ORIGIN}tokenizer`,
    size: tokenizer.length,
    sha256: sum(tokenizer),
  },
}))
mock.module('./voices', () => ({
  styleOf: () => ({
    url: `${ORIGIN}style`,
    size: style.length,
    sha256: sum(style),
  }),
}))
const files = await import('./files')

/** As much of Cache Storage as is used. */
function fakeCaches() {
  const stores = new Map<string, Map<string, Uint8Array>>()
  const cacheOf = (store: Map<string, Uint8Array>) => ({
    keys: async () => [...store.keys()].map((url) => ({ url })),
    match: async (url: string) =>
      store.has(url) ? new Response(store.get(url)!.slice()) : undefined,
    put: async (url: string, response: Response) =>
      void store.set(url, await response.bytes()),
    delete: async ({ url }: { url: string }) => store.delete(url),
  })
  return {
    stores,
    has: async (name: string) => stores.has(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map())
      return cacheOf(stores.get(name)!)
    },
  }
}
let kept: ReturnType<typeof fakeCaches>
let requests: string[]
/** What the network does with a request, instead of answering it. */
let onRequest: (key: string) => Response | void
const realFetch = globalThis.fetch

beforeEach(() => {
  kept = fakeCaches()
  requests = []
  onRequest = () => {}
  Object.assign(globalThis, {
    caches: kept,
    fetch: async (url: string, options: RequestInit = {}) => {
      const range = new Headers(options.headers).get('range')
      const key = url.replace(ORIGIN, '') + (range ? ` ${range}` : '')
      requests.push(key)
      const changed = onRequest(key)
      if (changed) return changed
      const all = { model, tokenizer, style }[url.replace(ORIGIN, '')]!
      const [from = 0, to = 0] = range?.match(/\d+/g)?.map(Number) ?? []
      return range
        ? new Response(all.slice(from, to + 1), { status: 206 })
        : new Response(all)
    },
  })
})
afterAll(() => {
  globalThis.fetch = realFetch
  Reflect.deleteProperty(globalThis, 'caches')
})

const download = (
  onProgress: (files: { done: number }) => void = () => {},
  signal = new AbortController().signal,
) => files.downloadFiles('zf_001', onProgress, signal)

test('loads everything once, in parts', async () => {
  const shown: number[] = []
  await download(({ done }) => shown.push(done))
  expect(requests).toEqual([
    'model bytes=0-3',
    'model bytes=4-7',
    'model bytes=8-9',
    'tokenizer',
    'style',
  ])
  const { done, total } = await files.checkFiles('zf_001')
  expect(done).toBe(total)
  expect(shown.at(-1)).toBe(total)
  expect(await files.readModel()).toEqual(model)
  expect(await files.readVocabulary()).toEqual({ a: 1 })
  expect(await files.readStyle('zf_001')).toEqual(new Float32Array([0.5]))
  await download()
  expect(requests).toHaveLength(5)
})

test('goes on with the missing parts after an interruption', async () => {
  const control = new AbortController()
  onRequest = (key) => {
    if (key === 'model bytes=4-7') control.abort()
  }
  expect(download(undefined, control.signal)).rejects.toThrow()
  await Bun.sleep(5)
  expect((await files.checkFiles('zf_001')).done).toBe(4)
  expect(files.readModel()).rejects.toThrow('incomplete')
  requests = []
  onRequest = () => {}
  await download()
  expect(requests[0]).toBe('model bytes=4-7')
  expect(await files.readModel()).toEqual(model)
})

test('tries again after a short break in the connection', async () => {
  let isBroken = true
  onRequest = (key) => {
    if (key !== 'style' || !isBroken) return
    isBroken = false
    throw new TypeError('Load failed')
  }
  await download()
  expect(requests.filter((key) => key === 'style')).toHaveLength(2)
})

test('keeps no file with other content', async () => {
  onRequest = (key) =>
    key === 'tokenizer'
      ? new Response(new Uint8Array(tokenizer.length))
      : undefined
  expect(download()).rejects.toBeInstanceOf(files.WrongFile)
  await Bun.sleep(5)
  expect(requests.filter((key) => key === 'tokenizer')).toHaveLength(1)
  expect((await files.checkFiles('zf_001')).done).toBe(10)
})

test('does not take the whole model for a part of it', async () => {
  onRequest = (key) =>
    key.startsWith('model') ? new Response(model) : undefined
  expect(download()).rejects.toThrow('200')
  await Bun.sleep(5)
  expect(kept.stores.get('natural-voice-new')?.size).toBe(0)
})

test('checking creates nothing, and deleting leaves nothing', async () => {
  expect((await files.checkFiles('zf_001')).done).toBe(0)
  expect(kept.stores.size).toBe(0)
  await download()
  kept.stores.set('natural-voice-old', new Map())
  kept.stores.set('workbox', new Map())
  await files.deleteOldFiles()
  expect([...kept.stores.keys()]).toEqual(['natural-voice-new', 'workbox'])
  await files.deleteFiles()
  expect((await files.checkFiles('zf_001')).done).toBe(0)
})

test('keeps only the current runtime', async () => {
  const load = (url: string) => files.readRuntime(url)
  onRequest = () => new Response(new Uint8Array([7]))
  await load('https://cipai.example/assets/ort-1.wasm')
  await load('https://cipai.example/assets/ort-1.wasm')
  expect(requests).toHaveLength(1)
  await load('https://cipai.example/assets/ort-2.wasm')
  expect([...kept.stores.get('natural-voice-new')!.keys()]).toEqual([
    'https://cipai.example/assets/ort-2.wasm',
  ])
})
