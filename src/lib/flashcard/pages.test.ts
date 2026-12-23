import { expect, test } from 'bun:test'
import {
  appendPage,
  applyChanges,
  FIRST_SIZE,
  loadFirstAndPage,
  nextOffset,
  removeItem,
} from './pages'

const page = (total: number, ...ids: number[]) => ({
  items: ids.map((id) => ({ id })),
  total,
})

test('the next page is added without repeating cards', () => {
  expect(appendPage(page(4, 1, 2), page(4, 2, 3))).toEqual(page(4, 1, 2, 3))
})

test('no card is skipped after shown ones left the filter', () => {
  const changes = new Map([
    [1, { id: 1 }],
    [7, { id: 7 }],
    [8, null],
  ])
  expect(nextOffset(page(4, 1, 2, 3), changes)).toBe(2)
  expect(nextOffset(page(4, 1, 2, 3), new Map())).toBe(3)
})

test('a page without new cards ends the list', () => {
  expect(appendPage(page(4, 1, 2), page(4))).toEqual(page(2, 1, 2))
})

test('removing a loaded card lowers the total, and no other one does', () => {
  expect(removeItem(page(4, 1, 2), 1)).toEqual(page(3, 2))
  expect(removeItem(page(4, 1, 2), 9)).toEqual(page(4, 1, 2))
})

test('changes made while a page was on its way are not lost', () => {
  const updated = { id: 2, name: 'new' }
  const changes = new Map([
    [1, null],
    [2, updated],
    [9, null],
  ])
  const late = { items: [1, 2, 3].map((id) => ({ id, name: 'old' })), total: 5 }
  expect(applyChanges(late, changes)).toEqual({
    items: [updated, { id: 3, name: 'old' }],
    total: 4,
  })
})

test.each(['first', 'page'])(
  'shows what arrives, without going back to less: %s is faster',
  async (faster) => {
    const shown: number[] = []
    await loadFirstAndPage(
      async (limit) => {
        const isFirst = limit === FIRST_SIZE
        if (isFirst !== (faster === 'first')) await Bun.sleep(1)
        return page(2, ...(isFirst ? [1] : [1, 2]))
      },
      ({ items }) => shown.push(items.length),
    )
    expect(shown).toEqual(faster === 'first' ? [1, 2] : [2])
  },
)

test('a failed request leaves the other one', async () => {
  const shown: number[] = []
  await loadFirstAndPage(
    async (limit) => (limit === FIRST_SIZE ? page(2, 1) : null),
    ({ items }) => shown.push(items.length),
  )
  expect(shown).toEqual([1])
})
