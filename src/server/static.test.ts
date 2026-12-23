import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'bun:test'
import '@/test/api'
import { createApp } from './app'

const directory = mkdtempSync(join(tmpdir(), 'cipai-ui-'))
let app: ReturnType<typeof createApp>

beforeAll(async () => {
  mkdirSync(join(directory, 'assets'))
  await Bun.write(join(directory, 'index.html'), '<p>app</p>')
  await Bun.write(join(directory, 'sw.js'), '')
  await Bun.write(join(directory, 'assets', 'index-abc123.js'), '1')
  app = createApp({ staticAssets: directory })
  await app.modules
})
afterAll(() => rmSync(directory, { recursive: true, force: true }))

async function cacheControl(path: string) {
  const response = await app.handle(new Request(`http://localhost${path}`))
  expect(response.status).toBe(200)
  return response.headers.get('cache-control')
}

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
