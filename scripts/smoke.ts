// Runs the built server, UI and CLI the way the Docker image does and tries the main
// flow over HTTP. Uses a temporary folder and an empty database, never real data.
// Needs a current build: bun run build:ui, build:server, build:cli and
// strokes:generate.
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const files = {
  'dist/server': 'server',
  'dist/cli': 'cli',
  'dist/ui': 'ui',
  'dist/strokes': 'dist/strokes',
  'drizzle/migrations': 'drizzle/migrations',
}
const missing = Object.keys(files).filter((path) => !existsSync(path))
if (missing.length > 0) {
  console.error(`Missing ${missing.join(', ')}. Build first.`)
  process.exit(1)
}

const directory = mkdtempSync(join(tmpdir(), 'cipai-smoke-'))
for (const [from, to] of Object.entries(files)) {
  cpSync(from, join(directory, to), { recursive: true })
}
mkdirSync(join(directory, 'db/sqlite'), { recursive: true })

const probe = Bun.serve({ port: 0, fetch: () => new Response() })
const origin = `http://localhost:${probe.port}`
const options = {
  cwd: directory,
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(probe.port),
    DB: './db/sqlite/db.sqlite',
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_SECRET: 'smoke-only-secret-smoke-only-secret',
  },
  stdout: 'pipe',
  stderr: 'pipe',
} as const
await probe.stop(true)

let cookie = ''
async function request(path: string, expected = 200, body?: unknown) {
  const response = await fetch(origin + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { cookie, origin, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  if (response.status !== expected) {
    throw new Error(`${path}: ${response.status}, not ${expected}. ${text}`)
  }
  console.log(`ok    ${path}`)
  return { response, text }
}

function runCli(...args: string[]) {
  const cli = Bun.spawnSync(['bun', './cli', ...args], options)
  if (!cli.success) throw new Error(`CLI: ${cli.stdout}${cli.stderr}`)
  console.log(`ok    cli ${args[0]} ${args[1]}`)
}

const server = Bun.spawn(['bun', './server'], options)
try {
  for (let attempt = 0; ; attempt++) {
    if (server.exitCode !== null) throw new Error('The server stopped.')
    const first = await fetch(origin).catch(() => null)
    // Fly sends the first visitor as soon as the port is open.
    if (first?.status === 200) break
    if (first) throw new Error(`The first request got ${first.status}.`)
    if (attempt === 3000) throw new Error('The server did not start.')
    await Bun.sleep(5)
  }

  const { text: html } = await request('/')
  const script = html.match(/\/assets\/[^"]+\.js/)?.[0]
  if (!script) throw new Error('index.html loads no script.')
  for (const path of [script, '/sw.js', '/manifest.webmanifest']) {
    await request(path)
  }
  await request('/api/tags', 401)

  const user = { username: 'test_smoke', password: 'smoke-password' }
  // prettier-ignore
  runCli('users', 'add', '--username', user.username, '--password', user.password)

  const login = await request('/api/auth/sign-in/username', 200, user)
  cookie = login.response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')

  const strokes = await request('/api/dictionary/strokes?char=%E7%8C%AB') // 猫
  if (!strokes.text.includes('"medians"')) throw new Error('No strokes.')

  await request('/api/dictionary/phrases', 200, {
    phrases: [{ charText: '猫', pinyinText: 'mao1', definitions: ['cat'] }],
  })
  const search = await request('/api/dictionary/search?q=cat')
  const [phrase] = JSON.parse(search.text) as { id: number }[]
  if (!phrase) throw new Error('Search did not find the new phrase.')
  const added = await request('/api/flashcards', 200, { phraseId: phrase.id })
  const card = JSON.parse(added.text) as { id: number }
  const cards = await request('/api/flashcards')
  if (!cards.text.includes('猫')) throw new Error('The card was not saved.')

  const review = (reps: number, status: number) =>
    request(`/api/flashcards/${card.id}/reviews`, status, {
      ratings: [{ direction: 'hanzi_to_meaning', rating: 'good', reps }],
    })
  await review(0, 200)
  await review(0, 409)
  runCli('flashcards', 'advance', '--username', user.username, '--days', '5')
  await review(1, 200)
  console.log('Smoke test passed.')
} catch (error) {
  console.error(`FAIL  ${error instanceof Error ? error.message : error}`)
  server.kill()
  console.error(await new Response(server.stdout).text())
  console.error(await new Response(server.stderr).text())
  process.exitCode = 1
} finally {
  server.kill()
  await server.exited
  rmSync(directory, { recursive: true, force: true, maxRetries: 10 })
}
