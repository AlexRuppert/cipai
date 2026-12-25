import {
  EMPTY_TEXT,
  followTexts,
  parseSavedText,
  switchText,
  type SavedText,
} from '@/lib/reader/saved-text'
import type { TextFilter, TextSort } from '@/lib/reader/text-filter'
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
export const textList = writable<{
  query: string
  filter: TextFilter
  sort: TextSort
}>({ query: '', filter: {}, sort: 'date' })

onOtherUser(() => {
  textList.value = { query: '', filter: {}, sort: 'date' }
  updateSavedText(EMPTY_TEXT)
  isTextOpen.value = false
})

/** Without an id, the text is only on this device until it is saved. */
export function openText(
  text: string,
  {
    id = null,
    title,
    origin,
    isFinished,
  }: {
    id?: number | null
    title?: string | null
    origin?: SavedText['origin']
    isFinished?: boolean
  } = {},
) {
  updateSavedText(
    switchText(savedText.value, {
      id,
      title: title ?? '',
      text,
      origin,
      isFinished,
    }),
  )
  isTextOpen.value = !!text
}

/** Call it with all texts that the server has. */
export function followServer(texts: Parameters<typeof followTexts>[1]) {
  updateSavedText(followTexts(savedText.value, texts))
}
