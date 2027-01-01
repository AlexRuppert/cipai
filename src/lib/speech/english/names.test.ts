import { expect, it } from 'bun:test'
import { toSigns } from '../natural/signs'
import { sayName } from './names'

it('says Chinese names by their syllables', () => {
  expect(sayName('Wang')).toBe(`${toSigns('wang')}1`)
  expect(sayName('Xiaoming')).toBe(`${toSigns('xiao')}1${toSigns('ming')}1`)
  expect(sayName('Schmidt')).toBeUndefined()
  expect(sayName('wang')).toBeUndefined()
})
