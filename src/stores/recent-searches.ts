import {
  addRecentSearch,
  parseRecentSearches,
} from '@/lib/search/recent-searches'
import { onOtherUser } from '@/lib/auth/user-change'
import { writable } from '@/lib/svelte.svelte'

const STORAGE_KEY = 'cipai.recent-searches.v1'

/** Kept on this device only. */
export const recentSearches = writable<string[]>(
  parseRecentSearches(localStorage.getItem(STORAGE_KEY)),
)

onOtherUser(() => save([]))

export const rememberSearch = (query: string) =>
  save(addRecentSearch(recentSearches.value, query))

function save(searches: string[]) {
  recentSearches.value = searches
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recentSearches.value))
  } catch (error) {
    console.warn('Recent searches could not be saved', error)
  }
}
