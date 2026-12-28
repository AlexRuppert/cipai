import { expect, test } from 'bun:test'
import { canHaveAid, chooseWrongParts, describePart, isWhole } from './parts'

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
    ['variant of 人[rén]', 'variant of 人'],
  ]
  for (const [definition, text] of texts)
    expect(describePart(definition)).toBe(text)
})

test('only a few parts with a shape of their own make up a whole character', () => {
  expect(isWhole(['亻', '木'])).toBe(true)
  expect(isWhole(['木'])).toBe(false)
  expect(isWhole(['乙', '丶'])).toBe(false)
  expect(isWhole(['口', '𠔉'])).toBe(false)
  expect(isWhole(['亠', '口', '冖', '儿'])).toBe(false)
})

test('wrong parts are not in the character, not even inside its parts', () => {
  // 想 is 相 and 心, and 相 is 木 and 目
  const own = ['想', '相', '心', '木', '目']
  for (let i = 0; i < 30; i++) {
    const wrong = chooseWrongParts(own, ['目', '田', '心'])
    expect(wrong).toHaveLength(3)
    expect(wrong[0]).toBe('田')
    expect(new Set([...wrong, ...own]).size).toBe(8)
  }
})
