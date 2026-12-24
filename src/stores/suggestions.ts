import { writable } from '@/lib/svelte.svelte'

const STORAGE_KEY = 'cipai.suggestions.closed'

/** Whether the user folded the suggestions, on this device. */
export const isSuggestionsClosed = writable<boolean>(
  localStorage.getItem(STORAGE_KEY) === '1',
)

export function closeSuggestions(isClosed: boolean) {
  isSuggestionsClosed.value = isClosed
  try {
    if (isClosed) localStorage.setItem(STORAGE_KEY, '1')
    else localStorage.removeItem(STORAGE_KEY)
  } catch (error) {
    console.warn('This choice could not be saved', error)
  }
}
