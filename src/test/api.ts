import config from '@/../drizzle.config'
import { auth } from '@/auth'
import { createApp } from '@/server/app'
import { initializePhraseDefinitionsFts } from '@/server/db/fts'
import { runMigrations } from '@/server/db/migration'
import type { SegmentsType } from '@/server/db/schema'

if (config.dbCredentials.url !== ':memory:') {
  throw new Error('Refusing to run: tests must use the in-memory database.')
}

await runMigrations()
initializePhraseDefinitionsFts()

export const app = createApp()

// Hashing is slow on purpose, so the same password is hashed only once.
const { password } = await auth.$context
const { hash } = password
const hashes = new Map<string, Promise<string>>()
password.hash = (text) => {
  const hashed = hashes.get(text) ?? hash(text)
  hashes.set(text, hashed)
  return hashed
}

export interface TestResponse<T> {
  status: number
  headers: Headers
  body: T
}

/**
 * Creates a signed-in user with a unique name. The database is shared between
 * tests, so use your own users and phrases instead of assuming empty tables.
 */
export async function createUser() {
  const name = `user_${crypto.randomUUID().slice(0, 8)}`
  const { headers, response } = await auth.api.signUpEmail({
    body: {
      email: `${name}@example.test`,
      name,
      username: name,
      password: 'password123',
    },
    returnHeaders: true,
  })
  const cookie = headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')

  return {
    id: response.user.id,
    name,
    cookie,
    /** Sends a request to `/api<path>`; T is the body shape the test expects. */
    async request<T = unknown>(
      method: string,
      path: string,
      body?: unknown,
    ): Promise<TestResponse<T>> {
      const response = await app.handle(
        new Request(`http://localhost/api${path}`, {
          method,
          headers: { cookie, 'content-type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        }),
      )
      const text = await response.text()
      let parsed: unknown = text
      try {
        parsed = JSON.parse(text)
      } catch {
        // plain-text and empty bodies stay strings
      }
      const { status, headers } = response
      return { status, headers, body: parsed as T }
    },
  }
}

export type TestUser = Awaited<ReturnType<typeof createUser>>

export function phraseInput(
  charText: string,
  pinyinText: string,
  definition: string,
) {
  return { charText, pinyinText, definitions: [definition] }
}

export function segmentInput(
  charText: string,
  pinyinText: string,
  definition: string,
  order: number,
  pos: SegmentsType = 'noun',
) {
  return { ...phraseInput(charText, pinyinText, definition), order, pos }
}
