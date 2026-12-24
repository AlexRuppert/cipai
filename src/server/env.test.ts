import { betterAuth } from 'better-auth'
import { expect, test } from 'bun:test'
import { checkEnv, trustedOrigins } from './env'

const valid = { PORT: '3000', BETTER_AUTH_SECRET: 'secret' }

test('accepts a valid configuration', () => {
  expect(checkEnv(valid)).toEqual({ errors: [], warnings: [] })
})

test.each([undefined, '', 'abc', '70000'])('rejects PORT=%s', (PORT) => {
  expect(checkEnv({ ...valid, PORT }).errors).toHaveLength(1)
})

test('warns about the ignored DB_FILE_NAME', () => {
  const env = { ...valid, DB_FILE_NAME: 'x.sqlite' }
  expect(checkEnv(env).warnings).toHaveLength(1)
  expect(checkEnv({ ...env, DB: 'y.sqlite' }).warnings).toEqual([])
})

test('the login accepts the Vite server only outside production', async () => {
  const BETTER_AUTH_URL = 'https://example.test/'
  expect(trustedOrigins({ BETTER_AUTH_URL, NODE_ENV: 'production' })).toEqual([
    'https://example.test',
  ])

  const { isTrustedOrigin } = await betterAuth({
    secret: 'test-only-secret-test-only-secret',
    baseURL: BETTER_AUTH_URL,
    trustedOrigins: trustedOrigins({ BETTER_AUTH_URL }),
  }).$context.then((context) => ({
    isTrustedOrigin: (url: string) => context.isTrustedOrigin(url),
  }))
  for (const origin of [
    'https://example.test',
    'https://localhost:5173',
    'http://localhost:5173',
    'https://192.168.178.20:5173',
  ])
    expect([origin, isTrustedOrigin(origin)]).toEqual([origin, true])
  for (const origin of [
    'https://evil.test:5173',
    'https://192.168.evil.test:5173',
  ])
    expect([origin, isTrustedOrigin(origin)]).toEqual([origin, false])
})
