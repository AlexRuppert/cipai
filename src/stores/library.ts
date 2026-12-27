import { SORTS, type CardFilter, type Sort } from '@/lib/flashcard/filter'
import { FlashcardsApi } from '@/lib/api/flashcards'
import { onOtherUser } from '@/lib/auth/user-change'
import { CardList, type CardQuery } from '@/lib/flashcard/card-list.svelte'
import { readCompact, saveCompact } from '@/lib/flashcard/compact-view'
import type { RowPlace } from '@/lib/row-place'
import type { Selected } from '@/lib/selection'
import { PAGE_SIZE } from '@/lib/flashcard/pages'
import { writable, writableRaw } from '@/lib/svelte.svelte'

const SORT_STORAGE_KEY = 'cipai.library.sort'

interface LibraryState {
  mode: 'all' | 'scheduled'
  text: string
  filter: CardFilter
  sort: Sort
  /** Short rows that open with a tap, instead of whole cards. */
  isCompact: boolean
}

function savedSort(): Sort {
  const saved =
    typeof window === 'undefined'
      ? null
      : window.localStorage.getItem(SORT_STORAGE_KEY)
  return SORTS.find((sort) => sort === saved) ?? 'added'
}

/**
 * What the library shows, as the user left it. Only the order and the compact view survive a restart: a filter
 * from another day would look like missing words.
 */
export let library = writable<LibraryState>({
  mode: 'all',
  text: '',
  filter: {},
  sort: savedSort(),
  isCompact: readCompact(
    typeof window === 'undefined' ? undefined : window.localStorage,
  ),
})

// the tags in a filter belong to one user
onOtherUser(() => {
  showOnly({})
  lists = null
  libraryPlace.value = null
  openCards.value = new Set()
})

/** All words that fit, whatever the library showed before. */
export function showOnly(filter: CardFilter) {
  library.value = { ...library.value, mode: 'all', text: '', filter }
}

export const SCHEDULED_DAYS = 7

type Lists = Record<LibraryState['mode'], CardList>

const createLists = (): Lists => ({
  all: new CardList((query) => FlashcardsApi.getFlashcards(query)),
  scheduled: new CardList((query) =>
    FlashcardsApi.getScheduledFlashcards(SCHEDULED_DAYS, {
      offset: 0,
      limit: PAGE_SIZE,
      intervals: false,
      ...query,
    }),
  ),
})

/** What was loaded, so that the library shows it at once when the user returns. */
let lists: Lists | null = null
/** Where the user was in it: the first card on the screen. Null at the top. */
export const libraryPlace = writableRaw<
  (RowPlace & { list: string; id: number }) | null
>(null)

/** The ids of cards that were opened in the compact view. */
export const openCards = writableRaw<Selected>(new Set())

/**
 * For the library when it opens. Only the cards of the same words are kept, and they must be
 * loaded again: other screens may have changed them.
 */
export function openLists(query: CardQuery): Lists {
  const { mode } = library.value
  const kept = lists?.[mode].has(query) ? lists[mode] : null
  lists = { ...createLists(), ...(kept && { [mode]: kept }) }
  return lists
}

export function saveSort(sort: Sort) {
  library.value.sort = sort
  try {
    window.localStorage.setItem(SORT_STORAGE_KEY, sort)
  } catch (error) {
    console.error('The order of the library was not saved', error)
  }
}

/** Starts with every row closed. */
export function setCompact(isCompact: boolean) {
  library.value.isCompact = isCompact
  openCards.value = new Set()
  saveCompact(isCompact, window.localStorage)
}
