import { expect, test } from 'bun:test'
import { createSharedChanges } from './shared-changes'

const START = { minutes: 5, order: 'new' }
type Settings = typeof START

/** The server answers only when told to. */
function setUp() {
  const requests: {
    patch: Partial<Settings>
    answer: (saved: Settings | null) => void
  }[] = []
  let shown = START
  const changes = createSharedChanges({
    initial: START,
    save: (patch) =>
      new Promise<Settings | null>((answer) =>
        requests.push({ patch, answer }),
      ),
    show: (settings) => (shown = settings),
  })
  return { changes, requests, shown: () => shown }
}

test('a change is shown at once, and taken back if it fails', async () => {
  const { changes, requests, shown } = setUp()
  const saving = changes.change({ minutes: 10 })
  expect(shown().minutes).toBe(10)
  await Bun.sleep(0)
  requests[0]!.answer(null)
  await saving
  expect(shown()).toEqual(START)
})

test('a failed change does not take back the one after it', async () => {
  const { changes, requests, shown } = setUp()
  const first = changes.change({ minutes: 10 })
  const second = changes.change({ order: 'old' })
  await Bun.sleep(0)
  expect(requests).toHaveLength(1)
  requests[0]!.answer(null)
  await first
  expect(shown()).toEqual({ minutes: 5, order: 'old' })
  requests[1]!.answer({ minutes: 5, order: 'old' })
  await second
  expect(shown()).toEqual({ minutes: 5, order: 'old' })
})

test('the answer to a change does not hide a newer one', async () => {
  const { changes, requests, shown } = setUp()
  const first = changes.change({ minutes: 10 })
  const second = changes.change({ minutes: 15 })
  await Bun.sleep(0)
  requests[0]!.answer({ ...START, minutes: 10 })
  await first
  expect(shown().minutes).toBe(15)
  requests[1]!.answer({ ...START, minutes: 15 })
  await second
  expect(shown().minutes).toBe(15)
})

test('what was loaded before a change was saved is outdated', async () => {
  const { changes, requests, shown } = setUp()
  const loaded = Promise.withResolvers<Settings | null>()
  const loading = changes.load(() => loaded.promise)
  const saving = changes.change({ minutes: 10 })
  await Bun.sleep(0)
  requests[0]!.answer({ ...START, minutes: 10 })
  await saving
  loaded.resolve(START)
  await loading
  expect(shown().minutes).toBe(10)
})

test('another user gets nothing of it', async () => {
  const { changes, requests, shown } = setUp()
  const saving = changes.change({ minutes: 10 })
  await Bun.sleep(0)
  changes.reset()
  expect(shown()).toEqual(START)
  requests[0]!.answer({ ...START, minutes: 10 })
  await saving
  expect(shown()).toEqual(START)
})
