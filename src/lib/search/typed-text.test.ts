import { expect, test } from 'bun:test'
import { createTypedText } from './typed-text'

function setup() {
  const reported: string[] = []
  return { reported, typed: createTypedText((text) => reported.push(text)) }
}

test('Hanzi are reported once chosen, not the pinyin before (Safari)', () => {
  const { reported, typed } = setup()
  typed.compositionStart('')
  typed.input('n')
  typed.input('ni')
  typed.input('') // the pinyin is deleted
  typed.input('你')
  expect(reported).toEqual([])
  typed.compositionEnd('你')
  typed.input('你a')
  expect(reported).toEqual(['你', '你a'])
})

test('a composition that is given up changes nothing', () => {
  const { reported, typed } = setup()
  typed.compositionStart('你')
  typed.input('你h')
  typed.input('你')
  typed.compositionEnd('你')
  typed.compositionEnd('你') // leaving the field
  expect(reported).toEqual([])
})

test('emptying the field is reported', () => {
  const { reported, typed } = setup()
  typed.input('')
  typed.compositionStart('你')
  typed.input('')
  typed.compositionEnd('')
  expect(reported).toEqual(['', ''])
})
