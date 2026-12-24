import {
  EMPTY_TEXT,
  parseSavedText,
  type SavedText,
} from '@/lib/reader/saved-text'
import { onOtherUser } from '@/lib/auth/user-change'
import { writable } from '@/lib/svelte.svelte'

const STORAGE_KEY = 'cipai.reader.v1'

/** Kept on this device only. */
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

/** Starts at the top of another text; how pinyin is shown stays. */
export function openText(text: string) {
  updateSavedText({ ...EMPTY_TEXT, text, pinyin: savedText.value.pinyin })
}
