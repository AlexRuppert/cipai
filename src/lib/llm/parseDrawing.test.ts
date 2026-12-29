import { expect, test } from 'bun:test'
import { parseDrawing } from './parseDrawing'

test('keeps the order, but no repeated or other characters and at most ten', () => {
  // a real answer
  expect(parseDrawing({ c: '馆馆饴馆饭' })).toEqual(['馆', '饴', '饭'])
  expect(parseDrawing({ c: '人, 入 a八。' })).toEqual(['人', '入', '八'])
  expect(parseDrawing({ c: '一二三四五六七八九十百' })).toHaveLength(10)
})

test('an empty answer means that nothing was recognized', () => {
  expect(parseDrawing({ c: '' })).toEqual([])
})

test.each([[null], [[]], [{}], [{ c: ['人'] }]])('rejects %j', (response) => {
  expect(() => parseDrawing(response)).toThrow('unexpected format')
})
