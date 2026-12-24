import { expect, test } from 'bun:test'
import { createTypedSearch, isWorthSearching } from './typed-search'

test('only the text after a pause is searched', async () => {
  const searched: string[] = []
  const typed = createTypedSearch((query) => searched.push(query), 5)
  for (const text of ['ch', 'chi', 'chif']) typed.type(text)
  await Bun.sleep(20)
  expect(searched).toEqual(['chif'])

  typed.type('chifan')
  typed.cancel()
  typed.type('chifa')
  typed.type('c') // deleted down to one letter
  await Bun.sleep(20)
  expect(searched).toEqual(['chif'])
})

test.each([
  ['吃', true],
  ['wo', true],
  ['w', false],
  [' w ', false],
  ['', false],
])('%p is worth searching: %p', (text, expected) => {
  expect(isWorthSearching(text)).toBe(expected)
})
