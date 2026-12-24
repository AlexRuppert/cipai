import {
  EMPTY_TEXT,
  followTexts,
  parseSavedText,
  switchText,
  type SavedText,
} from '@/lib/reader/saved-text'
import type { TextFilter } from '@/lib/reader/text-filter'
import { onOtherUser } from '@/lib/auth/user-change'
import { writable } from '@/lib/svelte.svelte'

const STORAGE_KEY = 'cipai.reader.v1'

/** The open text and how it is shown, on this device. */
export const savedText = writable<SavedText>(
  parseSavedText(localStorage.getItem(STORAGE_KEY)),
)

export function updateSavedText(changes: Partial<SavedText>) {
  savedText.value = { ...savedText.value, ...changes }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedText.value))
  } catch (error) {
    console.warn('The text of the reader could not be saved', error)
  }
}

/**
 * Whether the reader returns to the open text instead of the list of texts. Not stored, so
 * the app starts with the list.
 */
export const isTextOpen = writable<boolean>(false)

/** What the list of texts shows, as the user left it, until the app is closed. */
export const textList = writable<{ query: string; filter: TextFilter }>({
  query: '',
  filter: {},
})

onOtherUser(() => {
  textList.value = { query: '', filter: {} }
  updateSavedText(EMPTY_TEXT)
  isTextOpen.value = false
})

/** Without an id, the text is only on this device until it is saved. */
export function openText(
  text: string,
  id: number | null = null,
  title: string | null = null,
) {
  updateSavedText(switchText(savedText.value, { id, title: title ?? '', text }))
  isTextOpen.value = !!text
}

/** Call it with all texts that the server has. */
export function followServer(
  texts: { id: number; title: string | null; content: string }[],
) {
  updateSavedText(followTexts(savedText.value, texts))
}
