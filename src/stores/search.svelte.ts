import { onOtherUser } from '@/lib/auth/user-change'
import { createLatest, createRouteQuery } from '@/lib/search/search-state'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { SearchModeArray, type SearchMode } from '@/views/searchDictionary'
import { SvelteSet } from 'svelte/reactivity'

/**
 * What the search shows, as the user left it, until the app is closed. An answer of AI, which
 * costs money, also arrives here while another screen is open.
 */
class SearchState {
  query = $state<string>('')
  mode = $state<SearchMode>(SearchModeArray[0])
  results = $state.raw<PhraseDto.Output.Get[]>([])
  /** The words of a sentence that has no entry itself, below the results. */
  words = $state.raw<PhraseDto.Output.Get[]>([])
  /** What was searched instead of the typed text, or empty. */
  searchedFor = $state<string>('')
  isSearching = $state<boolean>(false)
  /** After an error only the search button tries again, not each typed letter. */
  hasFailed = $state<boolean>(false)
  /** The query that found nothing, or empty. */
  fruitlessQuery = $state<string>('')
  /** The query of the last search that was started, and of the one whose results are shown. */
  startedQuery = ''
  shownQuery = ''
  /** `LocalDictionaryApi.changes` when the results were found. */
  foundAt = 0
  /** Entries added since the search; its results do not know about them. */
  readonly addedKeys = new SvelteSet<string>()
  readonly latest = createLatest()
  routeQuery = createRouteQuery()

  clearResults() {
    this.results = []
    this.words = []
    this.searchedFor = ''
    this.shownQuery = ''
    this.fruitlessQuery = ''
    this.addedKeys.clear()
  }

  reset() {
    this.latest.start()
    this.clearResults()
    this.query = ''
    this.mode = SearchModeArray[0]
    this.isSearching = false
    this.hasFailed = false
    this.startedQuery = ''
    this.routeQuery = createRouteQuery()
  }
}

export const searchState = new SearchState()

onOtherUser(() => searchState.reset())
