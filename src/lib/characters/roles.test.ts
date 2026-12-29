import { describe, expect, test } from 'bun:test'
import {
  findRelatives,
  hasPart,
  isSameForm,
  soundLikeness,
  soundPart,
  type Roles,
} from './roles'

const QING = { char: '青', pinyin: ['qing1'] }
const ROLES: Record<string, Roles> = {
  晴: { meaning: ['日'], sound: [QING] },
  请: { meaning: ['讠'], sound: [QING] },
  情: { meaning: ['忄'], sound: [QING] },
  猜: { meaning: ['犭'], sound: [QING] },
  明: { meaning: ['日'], sound: [] },
  想: { meaning: ['心'], sound: [{ char: '相', pinyin: ['xiang4'] }] },
  亮: { meaning: [], sound: [{ char: '京', pinyin: ['jing1'] }] },
}
const rolesOf = (char: string) => ROLES[char] ?? { meaning: [], sound: [] }

describe('syllables', () => {
  test.each([
    ['qing2', 'qing1', 'same'],
    ['lv4', 'lü3', 'same'],
    ['jing4', 'qing1', 'rhymes'],
    ['lian3', 'qian1', 'rhymes'],
    ['jiu3', 'you3', 'rhymes'],
    ['shi1', 'si4', 'rhymes'],
    ['yuan2', 'wan2', 'rhymes'],
    ['ju4', 'yu2', 'rhymes'],
    ['liang4', 'jing1', null],
    ['cai1', 'qing1', null],
    ['shi1', 'ji1', null],
    ['xie2', 'ge1', null],
    ['qu4', 'lu4', null],
  ] as const)('%s and %s: %p', (a, b, likeness) => {
    expect(soundLikeness(a, b)).toBe(likeness)
    expect(soundLikeness(b, a)).toBe(likeness)
  })
})

test('a part that no longer sounds like the character is no hint', () => {
  expect(soundPart('晴', 'qing2', rolesOf)).toMatchObject({
    char: '青',
    likeness: 'same',
  })
  expect(soundPart('亮', 'liang4', rolesOf)).toBeNull()
  expect(soundPart('猜', 'cai1', rolesOf)).toBeNull()
})

test('forms of a part are the same', () => {
  expect(isSameForm('忄', '心')).toBe(true)
  expect(isSameForm('日', '月')).toBe(false)
  expect(hasPart(['木', '灬'], '火')).toBe(true)
  // too much alike to be told apart in a question
  expect(hasPart(['囗'], '口')).toBe(true)
})

describe('relatives', () => {
  const met = [
    { char: '明', pinyin: 'ming2' },
    { char: '猜', pinyin: 'cai1' },
    { char: '请', pinyin: 'qing3' },
    { char: '情', pinyin: 'qing2' },
    { char: '请', pinyin: 'qing5' },
  ]
  const sunny = { char: '晴', pinyin: 'qing2' }

  test('share the sound first, the best known in front', () => {
    expect(findRelatives(sunny, met, rolesOf)).toEqual({
      role: 'sound',
      part: '青',
      characters: [met[2]!, met[3]!],
    })
  })

  test('share the meaning otherwise', () => {
    expect(findRelatives(sunny, met.slice(0, 2), rolesOf)).toEqual({
      role: 'meaning',
      part: '日',
      characters: [met[0]!],
    })
  })

  test('can be the part itself, and are never the character', () => {
    const own = { char: '青', pinyin: 'qing1' }
    expect(findRelatives(sunny, [sunny, own], rolesOf)?.characters).toEqual([
      own,
    ])
    expect(findRelatives(sunny, [sunny], rolesOf)).toBeNull()
  })
})
