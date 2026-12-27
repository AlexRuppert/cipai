import { beforeEach, expect, test } from 'bun:test'
import { itemKey, itemsOf, withItems, type TrainingItem } from './items'
import type { WithAnswers } from './choices'
import { createTrainingSync } from './sync'

const about = (item: string, ...answers: boolean[]): TrainingItem => ({
  training: 'hear',
  item,
  answers,
  isSoon: false,
  isLeftOut: false,
})

/** What the account has. */
let account: TrainingItem[] = []
let isOnline = true
/** Items that the server does not accept. */
let bad = new Set<string>()
beforeEach(() => {
  account = []
  isOnline = true
  bad = new Set()
})

/** `saved` is the storage, which outlives a restart. */
function createDevice(own: TrainingItem[] = [], saved = new Map()) {
  let items = own
  const sync = createTrainingSync({
    storage: () => ({
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => void saved.set(key, value),
    }),
    load: async () => (isOnline ? account : null),
    save: async (sent) => {
      if (!isOnline) return 'failed'
      if (sent.some(({ item }) => bad.has(item))) return 'refused'
      const keys = new Set(sent.map(itemKey))
      account = [
        ...account.filter((item) => !keys.has(itemKey(item))),
        ...sent.filter(({ answers }) => answers.length),
      ]
      return 'saved'
    },
  })
  const register = () =>
    sync.register({
      trainings: ['hear'],
      items: () => items,
      show: (shown) => (items = shown),
    })
  register()
  return {
    sync,
    saved,
    get items() {
      return items
    },
    change(next: TrainingItem[]) {
      const before = items
      items = next
      sync.changed(before, next)
    },
  }
}

test('an answer reaches the account and other devices', async () => {
  const phone = createDevice()
  const tablet = createDevice()
  phone.change([about('1', true)])
  expect(await phone.sync.sync()).toBe(true)
  expect(phone.sync.isWaiting()).toBe(false)
  await tablet.sync.sync()
  expect(tablet.items).toEqual([about('1', true)])
})

test('results from before the account had them are added, not replaced', async () => {
  account = [about('1', false), about('3', true)]
  const device = createDevice([about('1', true), about('2', true)])
  expect(device.sync.isWaiting()).toBe(true)
  await device.sync.sync()
  expect(device.items).toEqual(account)
  expect(new Set(account)).toEqual(
    new Set([about('1', false), about('2', true), about('3', true)]),
  )
  // only the first time: what was deleted elsewhere stays deleted
  account = []
  await createDevice(device.items, device.saved).sync.sync()
  expect(account).toEqual([])
})

test('without a connection, changes wait, also after a restart', async () => {
  const device = createDevice([about('1', true)])
  await device.sync.sync()
  isOnline = false
  device.change([about('2', false)])
  expect(await device.sync.sync()).toBe(false)
  expect(device.items).toEqual([about('2', false)])

  isOnline = true
  account = [about('1', true, true), about('2', true), about('4', true)]
  const again = createDevice(device.items, device.saved)
  expect(again.sync.isWaiting()).toBe(true)
  await again.sync.sync()
  // 1 was removed and 2 answered here; 4 is from another device
  expect(again.items).toEqual([about('2', false), about('4', true)])
  expect(account).toEqual([about('4', true), about('2', false)])
})

test('a training that is not loaded is neither sent nor deleted', async () => {
  const saved = new Map([
    [
      'cipai.training-sync.v1',
      JSON.stringify({ isMoved: true, unsent: ['speak/1'] }),
    ],
  ])
  account = [{ ...about('1', true), training: 'speak' } as TrainingItem]
  const device = createDevice([], saved)
  device.change([about('2', true)])
  await device.sync.sync()
  expect(account).toHaveLength(2)
  expect(device.sync.isWaiting()).toBe(true)
})

test('a refused item does not hold up the others', async () => {
  bad.add('2')
  const device = createDevice()
  device.change(['1', '2', '3', '4', '5'].map((item) => about(item, true)))
  expect(await device.sync.sync()).toBe(true)
  expect(account.map(({ item }) => item)).toEqual(['1', '3', '4', '5'])
  expect(device.sync.isWaiting()).toBe(false)
})

test('nothing of one user gets into the account of the next', async () => {
  const device = createDevice()
  device.change([about('1', true)])
  const running = device.sync.sync()
  device.sync.reset()
  expect(await running).toBe(false)
  expect(account).toEqual([])
  expect(device.sync.isWaiting()).toBe(false)
})

test('a training is the same after it was split into items', () => {
  const training: WithAnswers = {
    group: 'missed',
    answers: { 一: [true], 二: [false] },
    soon: ['二', '三'],
    leftOut: ['四'],
  }
  const items = itemsOf('characters', training)
  expect(items.map(({ item }) => item)).toEqual(['一', '二', '三', '四'])
  expect(
    withItems<WithAnswers>(
      { ...training, answers: {}, soon: [], leftOut: [] },
      items,
    ),
  ).toEqual(training)
})
