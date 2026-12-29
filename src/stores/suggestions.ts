import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { SuggestionsApi } from '@/lib/api/suggestions'
import { onOtherUser } from '@/lib/auth/user-change'
import { createLatest } from '@/lib/search/search-state'
import { writable, writableRaw } from '@/lib/svelte.svelte'
import type { SuggestionsDto } from '@/server/api/suggestions/suggestions.schema'

const STORAGE_KEY = 'cipai.suggestions.closed'

const EMPTY: SuggestionsDto.List = { words: [], isStart: false }

/** The new words for the user. They stay, so that an empty search field shows them at once. */
export const suggestions = writableRaw<SuggestionsDto.List>(EMPTY)
/** The state of the library that they fit, see `LocalDictionaryApi.changes`. */
let fitsChanges: number | null = null
const latest = createLatest()

onOtherUser(() => {
  latest.start()
  suggestions.value = EMPTY
  fitsChanges = null
})

/** If that fails, there are none. */
export async function loadSuggestions() {
  if (fitsChanges === LocalDictionaryApi.changes) return
  const isCurrent = latest.start()
  const { changes } = LocalDictionaryApi
  const list = await SuggestionsApi.list()
  if (!list || !isCurrent()) return
  suggestions.value = list
  fitsChanges = changes
}

/** After the user decided about some of them, which changes the library too. */
export async function dropSuggestions(
  done: SuggestionsDto.Word[],
  /** With fewer, others are loaded. */
  atLeast: number,
) {
  const ids = new Set(done.map(({ id }) => id))
  const { words, isStart } = suggestions.value
  const left = words.filter(({ id }) => !ids.has(id))
  suggestions.value = { words: left, isStart }
  if (left.length < atLeast && !isStart) {
    fitsChanges = null
    await loadSuggestions()
  } else fitsChanges = LocalDictionaryApi.changes
}

export const restoreSuggestion = (word: SuggestionsDto.Word) => {
  const { words, isStart } = suggestions.value
  suggestions.value = { words: [word, ...words], isStart }
  fitsChanges = LocalDictionaryApi.changes
}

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
