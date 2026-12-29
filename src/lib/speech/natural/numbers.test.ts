import { expect, test } from 'bun:test'
import { spellNumbers } from './numbers'

test.each([
  ['0', '零'],
  ['15', '十五'],
  ['105', '一百零五'],
  ['115', '一百一十五'],
  ['1010', '一千零一十'],
  ['12000', '一万二千'],
  ['100,050', '十万零五十'],
  ['3.14', '三点一四'],
  ['50%', '百分之五十'],
  ['2%', '百分之二'],
  ['10:05', '十点零五分'],
  ['2:30', '两点三十分'],
  ['3-5', '三到五'],
  ['13800138000', '一三八零零一三八零零零'],
  ['007', '零零七'],
  ['１２', '十二'],
])('reads %s as %s', (digits, expected) => {
  expect(spellNumbers(digits)).toBe(expected)
})

test('what follows decides how a number is read', () => {
  expect(spellNumbers('2024', '年')).toBe('二零二四')
  expect(spellNumbers('2024', '个')).toBe('二千零二十四')
  expect(spellNumbers('2', '个')).toBe('两')
  expect(spellNumbers('2', '月')).toBe('二')
})
