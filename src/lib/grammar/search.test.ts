import { expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import catalogue from '@/assets/data/grammar/catalogue.json'
import type { GrammarPoint } from './grammar'
import { searchPoints } from './search'

const folder = 'src/assets/data/grammar/points'
const points: GrammarPoint[] = await Promise.all(
  readdirSync(folder).map((file) => Bun.file(`${folder}/${file}`).json()),
)
const texts = new Map(points.map((point) => [point.id, point]))
const find = (text: string) =>
  searchPoints(text, catalogue, texts).map(({ id }) => id)

test('finds points by English terms, exact and easy ones first', () => {
  expect(find('passive').slice(0, 2)).toEqual(['bei', 'passive-without-bei'])
  expect(find('Because')[0]).toBe('because')
  expect(find('to want').slice(0, 2)).toEqual(['xiang', 'yao'])
  expect(find('don’t')[0]).toBe('bie')
  expect(find('stay in place')).toEqual(['question-words'])
})

test('finds a term while it is typed', () => {
  expect(find('compar')).toContain('bi')
})

test('finds points by the Chinese words of the pattern', () => {
  expect(find('虽然 但是')).toEqual(['although'])
  expect(find('虽然…但是')).toEqual(['although'])
  expect(find('因为所以')).toEqual(['because'])
  expect(find('越…越')[0]).toBe('the-more')
  expect(find('把').slice(0, 4).toSorted()).toEqual([
    'ba',
    'ba-as',
    'ba-give',
    'ba-place',
  ])
})

test('finds points by pinyin, with or without tones', () => {
  expect(find('ba')).toContain('ba')
  expect(find('bǎ')).toContain('ba')
  expect(find('ba4')).not.toContain('ba')
  expect(find('suiran danshi')).toContain('although')
  expect(find('yue lai yue')[0]).toBe('more-and-more')
})

test('finds nothing for other words, sentences and empty texts', () => {
  for (const text of ['猫', '没人', '虽然很贵,但是我喜欢', 'zebra', '', '?'])
    expect(find(text)).toEqual([])
})
