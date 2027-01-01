import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, expect, test } from 'bun:test'
import '@/test/api'
import { createApp } from './app'

// Kept for the next run: on Windows, Bun sometimes never finishes reading a new file, which
// the static plugin does for each response.
const directory = join('node_modules', '.cache', 'static-test')
const SCRIPT = '/* code */'.repeat(200)
const FILES = {
  'index.html': '<p>app</p>',
  'sw.js': '',
  'assets/index-abc123.js': '1',
  'assets/large-abc123.js': SCRIPT,
  'assets/voice-abc123.wasm': SCRIPT,
  'icon.png': SCRIPT,
}
let app: ReturnType<typeof createApp>

beforeAll(async () => {
  mkdirSync(join(directory, 'assets'), { recursive: true })
  for (const [name, content] of Object.entries(FILES)) {
    const file = join(directory, name)
    if (!existsSync(file)) writeFileSync(file, content)
  }
  app = createApp({ staticAssets: directory })
  await app.modules
})

async function cacheControl(path: string) {
  const response = await app.handle(new Request(`http://localhost${path}`))
  expect(response.status).toBe(200)
  return response.headers.get('cache-control')
}

test('scripts and WebAssembly are compressed, pictures are not', async () => {
  const get = (path: string, encoding = 'gzip, br') =>
    app.handle(
      new Request(`http://localhost${path}`, {
        headers: { 'accept-encoding': encoding },
      }),
    )
  // twice, because the second answer comes from memory
  for (let i = 0; i < 2; i++) {
    const packed = await get('/assets/large-abc123.js')
    expect(packed.headers.get('content-encoding')).toBe('gzip')
    expect(packed.headers.get('content-type')).toStartWith('text/javascript')
    expect(packed.headers.get('cache-control')).toContain('max-age=31536000')
    const bytes = new Uint8Array(await packed.arrayBuffer())
    expect(new TextDecoder().decode(Bun.gunzipSync(bytes))).toBe(SCRIPT)
  }
  const program = await get('/assets/voice-abc123.wasm')
  expect(program.headers.get('content-encoding')).toBe('gzip')
  expect(program.headers.get('content-type')).toBe('application/wasm')
  const plain = await get('/assets/large-abc123.js', 'identity')
  expect(plain.headers.get('content-encoding')).toBeNull()
  expect(await plain.text()).toBe(SCRIPT)
  const picture = await get('/icon.png')
  expect(picture.headers.get('content-encoding')).toBeNull()
})

test('files with a hash in their name are cached for good', async () => {
  expect(await cacheControl('/assets/index-abc123.js')).toContain(
    'max-age=31536000',
  )
})

test('the app may use the microphone, for speaking tones', async () => {
  const response = await app.handle(new Request('http://localhost/'))
  expect(response.headers.get('permissions-policy')).toContain(
    'microphone=(self)',
  )
})

test('files that change with a deployment are always checked', async () => {
  for (const path of ['/', '/index.html', '/sw.js']) {
    expect(await cacheControl(path)).toContain('no-cache')
  }
})

test('files do not hide the session', async () => {
  const response = await app.handle(
    new Request('http://localhost/api/auth/get-session'),
  )
  expect(response.status).toBe(200)
  expect(await response.json()).toBeNull()
})

test('all files of the UI keep the page isolated, which the natural voice needs for threads', async () => {
  for (const path of [
    '/',
    '/assets/index-abc123.js',
    '/assets/large-abc123.js', // compressed
    '/icon.png',
  ]) {
    const { headers } = await app.handle(
      new Request(`http://localhost${path}`, {
        headers: { 'accept-encoding': 'gzip' },
      }),
    )
    expect(headers.get('cross-origin-opener-policy')).toBe('same-origin')
    expect(headers.get('cross-origin-embedder-policy')).toBe('require-corp')
    expect(headers.get('cross-origin-resource-policy')).toBe('same-origin')
    const policy = headers.get('content-security-policy')
    expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval'")
    expect(policy).toContain('https://huggingface.co https://*.hf.co')
    expect(policy).toContain("media-src 'self' blob:")
  }
})
