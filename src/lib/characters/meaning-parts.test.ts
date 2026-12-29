import hsk from '@/assets/data/hsk/words.json'
import { rolesOf } from '@/server/api/characters/character-roles'
import { expect, test } from 'bun:test'
import { MEANING_PARTS } from './meaning-parts'
import { isSameForm } from './roles'

const IN_HSK = new Set(
  Object.values(hsk)
    .flat()
    .join('')
    .match(/\p{Script=Han}/gu),
)
const CHARS = MEANING_PARTS.map(({ char }) => char)

test('there are 40 to 50 different parts', () => {
  expect(CHARS.length).toBeGreaterThanOrEqual(40)
  expect(CHARS.length).toBeLessThanOrEqual(50)
  expect(new Set(CHARS).size).toBe(CHARS.length)
  const meanings = MEANING_PARTS.map(({ meaning }) => meaning)
  expect(new Set(meanings).size).toBe(meanings.length)
})

test('each explains at least four characters of HSK 1 to 4', () => {
  const amounts = MEANING_PARTS.map(({ char }) => ({
    char,
    isEnough:
      [...IN_HSK].filter((other) =>
        rolesOf(other).meaning.some((part) => isSameForm(part, char)),
      ).length >= 4,
  }))
  expect(amounts.filter(({ isEnough }) => !isEnough)).toEqual([])
})

test('every example has the part for its meaning', () => {
  const wrong = MEANING_PARTS.flatMap(({ char, examples }) =>
    examples
      .map((example) => example.char)
      .filter(
        (example) =>
          !rolesOf(example).meaning.some((part) => isSameForm(part, char)),
      )
      .map(
        (example) => `${char}: ${example} ${rolesOf(example).meaning.join('')}`,
      ),
  )
  expect(wrong).toEqual([])
  for (const { examples } of MEANING_PARTS)
    expect(examples.length).toBeGreaterThanOrEqual(3)
})

test('every example has a reading and a meaning', () => {
  const all = MEANING_PARTS.flatMap(({ examples }) => examples)
  expect(
    all.filter(
      ({ char, pinyin, meaning }) =>
        char.length !== 1 || !/^[a-z]+[1-5]$/.test(pinyin) || !meaning,
    ),
  ).toEqual([])
  expect(new Set(all.map(({ char }) => char)).size).toBe(all.length)
})

test('what is near another part is in the set too', () => {
  expect(
    MEANING_PARTS.flatMap(({ near = '' }) => [...near]).filter(
      (part) => !CHARS.includes(part),
    ),
  ).toEqual([])
})
