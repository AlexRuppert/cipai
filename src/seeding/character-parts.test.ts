import { expect, test } from 'bun:test'
import { isInFonts } from '@/lib/characters/parts'
import { buildCharacterParts, chooseParts } from './character-parts'
import byHand from './character-parts.json'

const split = (options: string[]) => options.map((parts) => [...parts])

test('a character is taken apart into parts that can be shown', () => {
  const cases: [char: string, options: string[], parts: string][] = [
    // the second way is usually best
    ['休', ['人木', '亻木'], '亻木'],
    ['您', ['你心'], '你心'],
    ['花', ['草化', '艸化', '艹化'], '艹化'],
    // the source adds the traditional form to some
    ['势', ['埶力勢', '执力勢'], '执力'],
    ['争', ['爫彐亅爭'], '刀彐亅'],
    ['巨', ['匚乛一', '匸㇆一'], '匚乛一'],
    ['门', ['丶丨㇆'], ''],
    ['十', ['一丨'], ''],
    // one picture, not 冂 and 一
    ['日', ['口一', '口丶'], ''],
    ['经', ['纟圣'], '纟又工'],
  ]
  const traditional = ['勢', '門']
  for (const [char, options, parts] of cases)
    expect(char + chooseParts(char, split(options), traditional).join('')).toBe(
      char + parts,
    )
})

test('each part has a name, also inside of parts', () => {
  const rows = buildCharacterParts(
    new Map([
      ['想', [['相', '心']]],
      ['相', [['木', '目']]],
      ['冷', [['冫', '令']]],
    ]),
    [
      { char: '相', pinyin: 'xiang1', definitions: ['each other'] },
      { char: '令', pinyin: 'ling4', definitions: ['(bound form) to order'] },
      { char: '令', pinyin: 'ling3', definitions: ['ream of paper'] },
    ],
  )
  const row = (char: string) => rows.find((r) => r.char === char)
  expect(row('想')?.decomposition).toEqual(['相', '心'])
  expect(row('想')?.allDecompositionItems?.toSorted()).toEqual(
    ['相', '心', '木', '目'].toSorted(),
  )
  expect(row('相')).toMatchObject({
    pinyin: 'xiang1',
    definition: 'each other',
  })
  expect(row('令')).toMatchObject({ pinyin: 'ling4', definition: 'to order' })
  expect(row('冫')).toMatchObject({ pinyin: '', definition: 'ice, cold' })
})

test('parts written by hand can be shown and are not the character itself', () => {
  const wrong = Object.entries(byHand.parts).filter(([char, parts]) =>
    [...parts].some((part) => part === char || !isInFonts(part)),
  )
  expect(wrong).toEqual([])
})
