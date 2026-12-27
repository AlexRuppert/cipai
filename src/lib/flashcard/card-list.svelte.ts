import { createLatest } from '@/lib/search/search-state'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { isExcluded } from './directions'
import { nextDue } from './knowledge'
import {
  appendPage,
  applyChange,
  applyChanges,
  loadFirstAndPage,
  nextOffset,
  PAGE_SIZE,
} from './pages'

type Page = FlashcardDto.Output.Page
type Card = FlashcardDto.Output.Get
/** Which cards to show; `offset` and `limit` are added for each page. */
export type CardQuery = Omit<FlashcardDto.Input.Query, 'offset' | 'limit'>
type Query = CardQuery
type Fetch = (
  query: Query & { offset?: number; limit?: number },
) => Promise<Page | null>

/** What was just reset is due by the clock of the server, which may be a little ahead. */
const CLOCK_TOLERANCE_MS = 60_000

/**
 * Cards that are loaded in pages. A load keeps the old ones until it is done. It outlives the
 * screen that created it, so it has getters: a `$derived` would end with that screen.
 */
export class CardList {
  /** Null until something was loaded. */
  // raw: replaced as a whole, so that loadMore can tell whether it changed
  page = $state.raw<Page | null>(null)
  /** What `page` is the answer to. */
  shown = $state.raw<Query>({})
  /** Changes when the cards of another query are shown. */
  get shownKey() {
    return JSON.stringify(this.shown)
  }
  isLoading = $state(false)
  /** Whether `page` still has the cards of an earlier query. */
  get isOutdated() {
    return this.shownKey !== JSON.stringify(this.#query)
  }
  /** Until then, loading more would ask for what is already on its way. */
  #isCompleting = $state(false)
  get hasMore() {
    return (
      !this.#isCompleting &&
      !!this.page &&
      this.page.items.length < this.page.total
    )
  }
  get hasFailed() {
    return !this.isLoading && !this.page
  }

  /** When the cards were last loaded. */
  loadedAt = new Date()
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

    const isCounted = this.#countedFor(query)
    const show = (page: Page) => {
      if (!isCurrent()) return
      this.page = applyChanges(page, this.#changes, isCounted)
      this.shown = query
      this.loadedAt = new Date()
      this.isLoading = false
    }
    // the first cards alone would shorten a list that is already shown, and a text
    // search costs the server too much to run it twice
    if (query.phraseQuery || (this.page && !this.isOutdated)) {
      // as many as before, or the user would lose the place in a long list
      const count = this.isOutdated ? 0 : (this.page?.items.length ?? 0)
      const page = await this.#fetch({
        ...query,
        ...(count > PAGE_SIZE && { limit: count }),
      })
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
    this.#change(card.id, card)
  }

  remove(id: number) {
    this.#change(id, null)
  }

  /** Call when the screen is left: the answers to running requests are ignored. */
  stop() {
    this.#latest.start()
  }

  #change(id: number, card: Card | null) {
    this.#changes.set(id, card)
    if (!this.page) return
    const isCounted = this.#countedFor(this.shown)
    this.page = applyChange(this.page, id, card, isCounted)
  }

  #countedFor({ skill }: Query) {
    return {
      due: ({ directions }: Card) => {
        const due = nextDue(directions, skill)
        return !!due && due.getTime() <= Date.now() + CLOCK_TOLERANCE_MS
      },
      excluded: ({ directions }: Card) => isExcluded(directions),
    }
  }
}
