import { expect, test } from 'bun:test'
import { fitButtons } from './footer'

test('the footer keeps what fits next to More', () => {
  const screens = ['search', 'library', 'review', 'reader']
  expect(fitButtons(screens, 448).hidden).toEqual([])
  expect(fitButtons(screens, 375).hidden).toEqual([])
  expect(fitButtons(screens, 360).hidden).toEqual([])
  expect(fitButtons(screens, 320)).toEqual({
    shown: ['search', 'library', 'review'],
    hidden: ['reader'],
  })
  expect(fitButtons(screens, 0).shown).toEqual(['search'])
})
