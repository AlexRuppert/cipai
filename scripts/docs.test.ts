import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Glob } from 'bun'

const paths = [
  'AGENTS.md',
  'README.md',
  ...['docs', '.github/instructions', '.claude/skills'].flatMap((folder) => [
    ...new Glob(`${folder}/**/*.md`).scanSync({ dot: true }),
  ]),
].map((path) => path.replaceAll('\\', '/'))

/** Without code, where brackets and # are no links and headings. */
const read = (path: string) =>
  readFileSync(path, 'utf8').replaceAll(/^```.*?^```/gms, '')

/** As GitHub names them. */
const anchorsOf = (path: string) =>
  [...read(path).matchAll(/^#+ (.+)$/gm)].map(([, title]) =>
    title!
      .trim()
      .toLowerCase()
      .replaceAll(/[^\p{L}\p{N}\s_-]/gu, '')
      .replaceAll(/\s/g, '-'),
  )

test.each(paths)('%s has no dead links', (path) => {
  const dead = [...read(path).matchAll(/\]\(([^)\s]+)\)/g)]
    .map(([, target]) => target!)
    .filter((target) => !/^[a-z]+:/.test(target))
    .filter((target) => {
      const [file, anchor] = target.split('#')
      const found = file ? join(dirname(path), decodeURI(file)) : path
      if (!existsSync(found)) return true
      return (
        !!anchor && found.endsWith('.md') && !anchorsOf(found).includes(anchor)
      )
    })
  expect(dead).toEqual([])
})

/** Only searched, never read as a whole. */
const LOGS = ['docs/concepts/decisions.md']
const MAX_CHARACTERS = 30_000

// agents read whole files, which fills their context
test.each(paths.filter((path) => !LOGS.includes(path)))(
  '%s is short enough; otherwise split it by topic',
  (path) => {
    expect(readFileSync(path, 'utf8').length).toBeLessThan(MAX_CHARACTERS)
  },
)
