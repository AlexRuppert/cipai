import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'bun:test'
import '@/test/api'
import { createApp } from './app'

const directory = mkdtempSync(join(tmpdir(), 'cipai-ui-'))
const SCRIPT = '/* code */'.repeat(200)
let app: ReturnType<typeof createApp>

beforeAll(async () => {
  mkdirSync(join(directory, 'assets'))
  await Bun.write(join(directory, 'index.html'), '<p>app</p>')
  await Bun.write(join(directory, 'sw.js'), '')
  await Bun.write(join(directory, 'assets', 'index-abc123.js'), '1')
  await Bun.write(join(directory, 'assets', 'large-abc123.js'), SCRIPT)
  await Bun.write(join(directory, 'icon.png'), SCRIPT)
  app = createApp({ staticAssets: directory })
  await app.modules
})
afterAll(() => rmSync(directory, { recursive: true, force: true }))

async function cacheControl(path: string) {
  const response = await app.handle(new Request(`http://localhost${path}`))
  expect(response.status).toBe(200)
  return response.headers.get('cache-control')
}

test('scripts are compressed, pictures are not', async () => {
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

test('files that change with a deployment are always checked', async () => {
  for (const path of ['/', '/index.html', '/sw.js']) {
    expect(await cacheControl(path)).toContain('no-cache')
  }
})
