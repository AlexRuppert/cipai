import { emptyItem, itemKey, MAX_ITEMS, type TrainingItem } from './items'
import type { TrainingName } from './trainings'

const STORAGE_KEY = 'cipai.training-sync.v1'

/** Where the device holds one training, or several. */
interface Holder {
  trainings: TrainingName[]
  items: () => TrainingItem[]
  /** Replaces what the device holds. It must not report this as a change. */
  show: (items: TrainingItem[]) => void
}

interface State {
  /** Whether the results from before the account had them were compared with it. */
  isMoved: boolean
  /** Keys of the items that the account does not have as they are here. */
  unsent: string[]
}

const byKey = (items: TrainingItem[]) =>
  new Map(items.map((item) => [itemKey(item), item]))
const isSame = (a: TrainingItem | undefined, b: TrainingItem | undefined) =>
  JSON.stringify(a) === JSON.stringify(b)

/**
 * Keeps the training of the device and of the account the same. The device can always go on
 * by itself: what could not be sent is kept and counts more than what the account has.
 */
export function createTrainingSync({
  storage,
  load,
  save,
}: {
  storage: () => Pick<Storage, 'getItem' | 'setItem'>
  /** Everything that the account has, or null if it failed. */
  load: () => Promise<TrainingItem[] | null>
  /** `refused` if it will never be accepted. */
  save: (items: TrainingItem[]) => Promise<'saved' | 'refused' | 'failed'>
}) {
  const holders: Holder[] = []
  /** In case the storage is full. */
  let state = read()
  /** Changes with the user, so that nothing gets into the account of another one. */
  let owner = {}
  let queue: Promise<unknown> = Promise.resolve()

  function read(): State {
    try {
      const saved: Partial<Record<keyof State, unknown>> | null = JSON.parse(
        storage().getItem(STORAGE_KEY) ?? 'null',
      )
      const unsent = Array.isArray(saved?.unsent) ? saved.unsent : []
      return {
        isMoved: saved?.isMoved === true,
        unsent: unsent.filter((key) => typeof key === 'string'),
      }
    } catch {
      return { isMoved: false, unsent: [] }
    }
  }

  function keep(changes: Partial<State>) {
    state = { ...state, ...changes }
    try {
      storage().setItem(STORAGE_KEY, JSON.stringify(state))
    } catch (error) {
      console.warn('Unsent training could not be kept', error)
    }
  }

  const here = () => byKey(holders.flatMap(({ items }) => items()))
  const addUnsent = (keys: string[]) =>
    keep({ unsent: [...new Set([...state.unsent, ...keys])] })

  /** One request after the other, so that an old state never replaces a newer one. */
  function inTurn<T>(run: (isCurrent: () => boolean) => Promise<T>) {
    const from = owner
    const result = queue.then(() => run(() => from === owner))
    queue = result.catch(() => {})
    return result
  }

  /** Whether it is decided. Of items that are refused, the good ones are still saved. */
  async function sendItems(
    items: TrainingItem[],
    isCurrent: () => boolean,
  ): Promise<boolean> {
    if (!isCurrent()) return false
    const result = await save(items)
    if (!isCurrent() || result === 'failed') return false
    if (result === 'refused' && items.length > 1) {
      const half = Math.ceil(items.length / 2)
      return (
        (await sendItems(items.slice(0, half), isCurrent)) &&
        (await sendItems(items.slice(half), isCurrent))
      )
    }
    // what was changed again meanwhile has to be sent again
    const now = here()
    const done = new Set(
      items
        .filter((item) => {
          const key = itemKey(item)
          return isSame(now.get(key) ?? emptyItem(key), item)
        })
        .map(itemKey),
    )
    keep({ unsent: state.unsent.filter((key) => !done.has(key)) })
    return true
  }

  /** A training whose store is not loaded would look as if it were empty. */
  const isHeld = (key: string) =>
    holders.some(({ trainings }) => trainings.includes(emptyItem(key).training))

  async function sendAll(isCurrent: () => boolean): Promise<boolean> {
    while (isCurrent() && state.unsent.some(isHeld)) {
      const now = here()
      const items = state.unsent
        .filter(isHeld)
        .slice(0, MAX_ITEMS)
        .map((key) => now.get(key) ?? emptyItem(key))
      if (!(await sendItems(items, isCurrent))) return false
    }
    return isCurrent()
  }

  async function loadAll(isCurrent: () => boolean): Promise<boolean> {
    const loaded = await load()
    if (!loaded || !isCurrent()) return false
    const items = byKey(loaded)
    const own = here()
    if (!state.isMoved) {
      addUnsent([...own.keys()].filter((key) => !items.has(key)))
      keep({ isMoved: true })
    }
    for (const key of state.unsent) {
      const item = own.get(key)
      if (item) items.set(key, item)
      else items.delete(key)
    }
    for (const { trainings, show } of holders)
      show([...items.values()].filter((i) => trainings.includes(i.training)))
    return true
  }

  return {
    /** Call it for all trainings before `sync`. */
    register: (holder: Holder) => void holders.push(holder),
    /** Whether something waits here for the account. */
    isWaiting: () => !state.isMoved || state.unsent.length > 0,
    /** Call it after a change by the user, with the items before and after it. */
    changed(before: TrainingItem[], after: TrainingItem[]) {
      const old = byKey(before)
      const next = byKey(after)
      const keys = [...new Set([...old.keys(), ...next.keys()])].filter(
        (key) => !isSame(old.get(key), next.get(key)),
      )
      if (!keys.length) return
      addUnsent(keys)
      void inTurn(sendAll)
    },
    /** Takes over what the account has and sends what it lacks. False if that failed. */
    sync: () =>
      inTurn(
        async (isCurrent) =>
          (await loadAll(isCurrent)) && (await sendAll(isCurrent)),
      ),
    /** For another user, once the device has forgotten the training of the one before. */
    reset() {
      owner = {}
      keep({ isMoved: true, unsent: [] })
    },
  }
}
