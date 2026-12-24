const STORAGE_KEY = 'cipai.user'

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

const forgetters = new Set<() => void>()

/** For everything on this device that only the user who made it should see. */
export const onOtherUser = (forget: () => void) => void forgetters.add(forget)

/**
 * Call after each sign-in. The same user keeps everything, also after an expired login. If
 * it is not known who used this device before, nothing is deleted.
 */
export function rememberUser(name: string, storage: Storage = localStorage) {
  const user = name.trim().toLowerCase()
  try {
    const previous = storage.getItem(STORAGE_KEY)
    if (previous !== null && previous !== user)
      for (const forget of forgetters) forget()
    storage.setItem(STORAGE_KEY, user)
  } catch (error) {
    console.warn('The user could not be remembered', error)
  }
}
