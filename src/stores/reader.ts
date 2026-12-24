import {
  EMPTY_TEXT,
  followTexts,
  parseSavedText,
  switchText,
  type SavedText,
} from '@/lib/reader/saved-text'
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

onOtherUser(() => updateSavedText(EMPTY_TEXT))

/** Without an id, the text is only on this device until it is saved. */
export function openText(text: string, id: number | null = null) {
  updateSavedText(switchText(savedText.value, { id, text }))
}

/** Call it with all texts that the server has. */
export function followServer(texts: { id: number; content: string }[]) {
  updateSavedText(followTexts(savedText.value, texts))
}
