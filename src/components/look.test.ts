// Rules for the look that are easy to forget; see .github/instructions/svelte-components.instructions.md.
import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const files = await Promise.all(
  [...new Glob('src/**/*.svelte').scanSync()].map(async (path) => ({
    path,
    code: await Bun.file(path).text(),
  })),
)
const filesWith = (pattern: RegExp) =>
  files.filter(({ code }) => pattern.test(code)).map(({ path }) => path)

test('nothing scrolls sideways: let it wrap, or open a ChoiceSheet', () => {
  expect(filesWith(/overflow-x-(auto|scroll)/)).toEqual([])
})

test('headings differ from text by the class "heading", not by a shade of gray', () => {
  expect(filesWith(/<h[2-6]\b[^>]*\bopacity-/)).toEqual([])
})
