import { expect, test } from 'bun:test'
import { countVisibleTags } from './visible-tags'

const layout = { gap: 5, overflowWidth: 20, controlWidth: 0 }

test('shows every tag when all fit exactly', () => {
  const chipWidths = [50, 50] // 50 + 5 + 50
  expect(countVisibleTags({ ...layout, chipWidths, availableWidth: 105 })).toBe(
    2,
  )
})

test('leaves room for the "+n" chip when some do not fit', () => {
  const chipWidths = [50, 50, 50]
  // 50 + 5 + 50 + 5 + 20 = 130
  expect(countVisibleTags({ ...layout, chipWidths, availableWidth: 130 })).toBe(
    2,
  )
  expect(countVisibleTags({ ...layout, chipWidths, availableWidth: 129 })).toBe(
    1,
  )
})

test('leaves room for the edit button', () => {
  const chipWidths = [50, 50]
  const controlWidth = 30
  // 50 + 5 + 20 + 5 + 30 = 110
  expect(
    countVisibleTags({
      ...layout,
      chipWidths,
      controlWidth,
      availableWidth: 110,
    }),
  ).toBe(1)
})

test('can hide all tags', () => {
  expect(
    countVisibleTags({ ...layout, chipWidths: [200], availableWidth: 100 }),
  ).toBe(0)
})
