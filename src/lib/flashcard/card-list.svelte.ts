import { createLatest } from '@/lib/search/search-state'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import {
  appendPage,
  applyChanges,
  loadFirstAndPage,
  removeItem,
  replaceItem,
} from './pages'

type Page = FlashcardDto.Output.Page
type Card = FlashcardDto.Output.Get
type Fetch = (
  query: string,
  page: { offset?: number; limit?: number },
) => Promise<Page | null>

/** Cards that are loaded in pages. A refresh keeps the old ones until it is done. */
export class CardList {
  /** Null until something was loaded for the current query. */
  // raw: replaced as a whole, so that loadMore can tell whether it changed
  page = $state.raw<Page | null>(null)
  query = $state('')
  isLoading = $state(false)
  /** Until then, loading more would ask for what is already on its way. */
  #isCompleting = $state(false)
  hasMore = $derived(
    !this.#isCompleting &&
      !!this.page &&
      this.page.items.length < this.page.total,
  )
  hasFailed = $derived(!this.isLoading && !this.page)

  /** Since the last load began; its answer may not have them yet. */
  #changes = new Map<number, Card | null>()
  #latest = createLatest()
  #fetch: Fetch

  constructor(fetch: Fetch) {
    this.#fetch = fetch
  }

  async load(query: string) {
    const isCurrent = this.#latest.start()
    if (query !== this.query) this.page = null
    this.query = query
    this.isLoading = true
    this.#isCompleting = true
    this.#changes.clear()

    const show = (page: Page) => {
      if (!isCurrent()) return
      this.page = applyChanges(page, this.#changes)
      this.isLoading = false
    }
    // the first cards alone would shorten a list that is already shown, and a text
    // search costs the server too much to run it twice
    if (query || this.page) {
      const page = await this.#fetch(query, {})
      if (page) show(page)
    } else {
      await loadFirstAndPage((limit) => this.#fetch(query, { limit }), show)
    }
    if (!isCurrent()) return
    this.isLoading = false
    this.#isCompleting = false
  }

  async loadMore() {
    const current = this.page
    if (!current) return
    const next = await this.#fetch(this.query, { offset: current.items.length })
    // dropped if the list was reloaded or a card changed meanwhile
    if (next && this.page === current) this.page = appendPage(current, next)
  }

  replace(card: Card) {
    this.#changes.set(card.id, card)
    if (this.page) this.page = replaceItem(this.page, card)
  }

  remove(id: number) {
    this.#changes.set(id, null)
    if (this.page) this.page = removeItem(this.page, id)
  }
}
