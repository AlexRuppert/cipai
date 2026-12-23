import { expect, test } from 'bun:test'

// Development, CI and production must run the same Bun version.
test.each([
  ['Dockerfile', /^FROM oven\/bun:(\S+)/m],
  ['.github/workflows/verify.yml', /bun-version: (\S+)/],
  ['.github/workflows/fly-deploy.yml', /bun-version: (\S+)/],
])('%s uses the Bun version of @types/bun', async (path, pattern) => {
  const { devDependencies } = await Bun.file('package.json').json()
  const version = devDependencies['@types/bun'].replace(/^[~^]/, '')
  expect((await Bun.file(path).text()).match(pattern)?.[1]).toBe(version)
})
