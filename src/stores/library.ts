import { SORTS, type CardFilter, type Sort } from '@/lib/flashcard/filter'
import { writable } from '@/lib/svelte.svelte'

const SORT_STORAGE_KEY = 'cipai.library.sort'

interface LibraryState {
  mode: 'all' | 'scheduled'
  text: string
  filter: CardFilter
  sort: Sort
}

function savedSort(): Sort {
  const saved =
    typeof window === 'undefined'
      ? null
      : window.localStorage.getItem(SORT_STORAGE_KEY)
  return SORTS.find((sort) => sort === saved) ?? 'added'
}

/**
 * What the library shows, as the user left it. Only the order survives a restart: a filter
 * from another day would look like missing words.
 */
export let library = writable<LibraryState>({
  mode: 'all',
  text: '',
  filter: {},
  sort: savedSort(),
})

export function saveSort(sort: Sort) {
  library.value.sort = sort
  try {
    window.localStorage.setItem(SORT_STORAGE_KEY, sort)
  } catch (error) {
    console.error('The order of the library was not saved', error)
  }
}
