import {
  addRecentSearch,
  parseRecentSearches,
} from '@/lib/search/recent-searches'
import { writable } from '@/lib/svelte.svelte'

const STORAGE_KEY = 'cipai.recent-searches.v1'

/** Kept on this device only. */
export const recentSearches = writable<string[]>(
  parseRecentSearches(localStorage.getItem(STORAGE_KEY)),
)

export function rememberSearch(query: string) {
  recentSearches.value = addRecentSearch(recentSearches.value, query)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recentSearches.value))
  } catch (error) {
    console.warn('Recent searches could not be saved', error)
  }
}
