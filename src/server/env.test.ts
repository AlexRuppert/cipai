import { expect, test } from 'bun:test'
import { checkEnv } from './env'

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
