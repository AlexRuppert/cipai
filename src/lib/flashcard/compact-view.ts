const STORAGE_KEY = 'cipai.library.compact'

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

/** Whether the library shows short rows. They are the default, because more words fit on a phone. */
export const readCompact = (storage: Storage | undefined) =>
  storage?.getItem(STORAGE_KEY) !== 'off'

export function saveCompact(isCompact: boolean, storage: Storage) {
  try {
    storage.setItem(STORAGE_KEY, isCompact ? 'on' : 'off')
  } catch (error) {
    console.error('The compact view of the library was not saved', error)
  }
}
