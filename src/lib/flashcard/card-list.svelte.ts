import { createLatest } from '@/lib/search/search-state'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import {
  appendPage,
  applyChanges,
  loadFirstAndPage,
  nextOffset,
  removeItem,
  replaceItem,
} from './pages'

type Page = FlashcardDto.Output.Page
type Card = FlashcardDto.Output.Get
/** Which cards to show; `offset` and `limit` are added for each page. */
type Query = Omit<FlashcardDto.Input.Query, 'offset' | 'limit'>
type Fetch = (
  query: Query & { offset?: number; limit?: number },
) => Promise<Page | null>

/** Cards that are loaded in pages. A load keeps the old ones until it is done. */
export class CardList {
  /** Null until something was loaded. */
  // raw: replaced as a whole, so that loadMore can tell whether it changed
  page = $state.raw<Page | null>(null)
  /** What `page` is the answer to. */
  shown = $state.raw<Query>({})
  /** Changes when the cards of another query are shown. */
  shownKey = $derived(JSON.stringify(this.shown))
  isLoading = $state(false)
  /** Whether `page` still has the cards of an earlier query. */
  isOutdated = $derived.by(() => this.shownKey !== JSON.stringify(this.#query))
  /** Until then, loading more would ask for what is already on its way. */
  #isCompleting = $state(false)
  hasMore = $derived(
    !this.#isCompleting &&
      !!this.page &&
      this.page.items.length < this.page.total,
  )
  hasFailed = $derived(!this.isLoading && !this.page)

  #query = $state.raw<Query>({})
  /** Since the last load began; its answer may not have them yet. */
  #changes = new Map<number, Card | null>()
  #latest = createLatest()
  #fetch: Fetch

  constructor(fetch: Fetch) {
    this.#fetch = fetch
  }

  /** Whether the cards for this query are here or on their way. */
  has(query: Query) {
    return (
      JSON.stringify(query) === JSON.stringify(this.#query) && !this.hasFailed
    )
  }

  async load(query: Query) {
    const isCurrent = this.#latest.start()
    this.#query = query
    this.isLoading = true
    this.#isCompleting = true
    this.#changes.clear()

    const show = (page: Page) => {
      if (!isCurrent()) return
      this.page = applyChanges(page, this.#changes)
      this.shown = query
      this.isLoading = false
    }
    // the first cards alone would shorten a list that is already shown, and a text
    // search costs the server too much to run it twice
    if (query.phraseQuery || (this.page && !this.isOutdated)) {
      const page = await this.#fetch(query)
      if (page) show(page)
    } else {
      await loadFirstAndPage((limit) => this.#fetch({ ...query, limit }), show)
    }
    if (!isCurrent()) return
    // what is shown must not look like the answer to a query that failed
    if (this.isOutdated) this.page = null
    this.isLoading = false
    this.#isCompleting = false
  }

  /** The same cards again, after a failure. */
  reload() {
    return this.load(this.#query)
  }

  async loadMore() {
    const current = this.page
    if (!current) return
    const next = await this.#fetch({
      ...this.#query,
      offset: nextOffset(current, this.#changes),
    })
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
