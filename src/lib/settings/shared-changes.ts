/**
 * Settings that are shown before the server has saved them. Changes are sent one after the
 * other, and one that fails takes back only itself.
 */
export function createSharedChanges<T extends object>({
  initial,
  save,
  show,
}: {
  initial: T
  /** Resolves to all settings as saved, or to null if it failed. */
  save: (patch: Partial<T>) => Promise<T | null>
  show: (settings: T) => void
}) {
  let saved = initial
  let waiting: Partial<T>[] = []
  let sending: Promise<unknown> = Promise.resolve()
  /** Changes when what is being loaded is outdated. */
  let version = 0
  /** Changes with the user. */
  let owner = {}

  const showAll = () => show(Object.assign({}, saved, ...waiting))

  async function send(patch: Partial<T>, from: object) {
    if (from !== owner) return
    const result = await save(patch).catch(() => null)
    if (from !== owner) return
    waiting = waiting.filter((other) => other !== patch)
    if (result) {
      saved = result
      version++
    }
    showAll()
  }

  return {
    async load(get: () => Promise<T | null>) {
      const before = version
      const loaded = await get()
      if (!loaded || before !== version) return
      saved = loaded
      showAll()
    },
    change(patch: Partial<T>): Promise<void> {
      waiting = [...waiting, patch]
      showAll()
      const from = owner
      const result = sending.then(() => send(patch, from))
      sending = result
      return result
    },
    /** For another user. */
    reset() {
      owner = {}
      version++
      saved = initial
      waiting = []
      showAll()
    },
  }
}
