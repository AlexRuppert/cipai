import { expect, test } from 'bun:test'
import {
  appendPage,
  applyChange,
  applyChanges,
  FIRST_SIZE,
  loadFirstAndPage,
  nextOffset,
} from './pages'

const never = { due: () => false, excluded: () => false }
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
  expect(applyChange(page(4, 1, 2), 1, null, never)).toEqual(page(3, 2))
  expect(applyChange(page(4, 1, 2), 9, null, never)).toEqual(page(4, 1, 2))
})

test('the number of due cards follows removals and resets', () => {
  const card = (id: number, isDue: boolean) => ({ id, isDue })
  const list = { items: [card(1, true), card(2, false)], total: 9, due: 5 }
  const dueAfter = (id: number, updated: ReturnType<typeof card> | null) =>
    applyChange(list, id, updated, {
      due: (c) => c.isDue,
      excluded: () => false,
    }).due
  expect(dueAfter(1, null)).toBe(4)
  expect(dueAfter(1, card(1, true))).toBe(5)
  expect(dueAfter(2, card(2, true))).toBe(6)
  expect(dueAfter(2, null)).toBe(5)
  expect(dueAfter(3, null)).toBe(5)
})

test('the number of excluded words follows changes and removals', () => {
  const card = (id: number, isOut: boolean) => ({ id, isOut })
  const list = { items: [card(1, true), card(2, false)], total: 9, excluded: 3 }
  const after = (id: number, updated: ReturnType<typeof card> | null) =>
    applyChange(list, id, updated, {
      due: () => true,
      excluded: (c) => c.isOut,
    })
  expect(after(1, card(1, false)).excluded).toBe(2)
  expect(after(2, card(2, true)).excluded).toBe(4)
  expect(after(1, null).excluded).toBe(2)
  expect(after(2, null)).not.toHaveProperty('due')
})

test('changes made while a page was on its way are not lost', () => {
  const updated = { id: 2, name: 'new' }
  const changes = new Map([
    [1, null],
    [2, updated],
    [9, null],
  ])
  const late = { items: [1, 2, 3].map((id) => ({ id, name: 'old' })), total: 5 }
  expect(applyChanges(late, changes, never)).toEqual({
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
