import { expect, test } from 'bun:test'
import { Glob, YAML } from 'bun'

const paths = [
  ...new Glob('.github/workflows/*.{yml,yaml}').scanSync({ dot: true }),
]

// Only the user starts builds, checks and deployments, never a push.
test.each(paths)('%s runs only when started by hand', async (path) => {
  const { on } = YAML.parse(await Bun.file(path).text()) as { on: object }
  expect(Object.keys(on)).toEqual(['workflow_dispatch'])
})
