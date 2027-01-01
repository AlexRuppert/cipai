import {
  EMPTY_TEXT,
  followTexts,
  parseSavedText,
  switchText,
  type SavedText,
} from '@/lib/reader/saved-text'
import type { TextFilter, TextSort } from '@/lib/reader/text-filter'
import { onOtherUser } from '@/lib/auth/user-change'
import type { RowPlace } from '@/lib/row-place'
import { writable, writableRaw } from '@/lib/svelte.svelte'
import type { ReaderDto } from '@/server/api/reader/reader.schema'

const STORAGE_KEY = 'cipai.reader.v1'

/** The open text and how it is shown, on this device. */
export const savedText = writable<SavedText>(
  parseSavedText(localStorage.getItem(STORAGE_KEY)),
)

/** Only what depends on the changed fields is computed again: the position changes at each pause. */
export function updateSavedText(changes: Partial<SavedText>) {
  Object.assign(savedText.value, changes)
  store()
}

/** For another text. */
function replaceSavedText(next: SavedText) {
  savedText.value = next
  store()
}

function store() {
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

/** Where the reader opens the text, such as at a sentence heard on a walk. Null for where the user was. */
export const startOfReading = writableRaw<number | null>(null)

/** What the list of texts shows, as the user left it, until the app is closed. */
export const textList = writable<{
  query: string
  filter: TextFilter
  sort: TextSort
}>({ query: '', filter: {}, sort: 'date' })

/** All texts as they were loaded last, so that the list is there at once. */
export const savedTexts = writableRaw<ReaderDto.SavedText[] | null>(null)
/** Where the user was in it: the first text on the screen. Null at the top. */
export const textsPlace = writableRaw<
  (RowPlace & { list: string; key: string }) | null
>(null)

onOtherUser(() => {
  savedTexts.value = null
  textsPlace.value = null
  textList.value = { query: '', filter: {}, sort: 'date' }
  replaceSavedText(EMPTY_TEXT)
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
  replaceSavedText(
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
  replaceSavedText(followTexts(savedText.value, texts))
}
