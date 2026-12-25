import { expect, test } from 'bun:test'
import { canHaveAid, describePart } from './parts'

const madeOf = (parts: string) => ({
  decompositionTree: { children: [...parts].map((char) => ({ char })) },
})

test('a character needs two real parts for a memory aid', () => {
  expect(canHaveAid(madeOf('亻木'))).toBe(true)
  expect(canHaveAid(madeOf('丿乀'))).toBe(false)
  expect(canHaveAid(madeOf('口丶'))).toBe(false)
  expect(canHaveAid({})).toBe(false)
})

test('describes a part without the words about radicals', () => {
  const texts: [string, string][] = [
    ['"person" radical in Chinese characters (Kangxi radical 9)', 'person'],
    ['step with the left foot (Kangxi radical 60)', 'step with the left foot'],
    ['radical in Chinese characters (Kangxi radical 4)', ''],
    ['tree', 'tree'],
  ]
  for (const [definition, text] of texts)
    expect(describePart(definition)).toBe(text)
})
