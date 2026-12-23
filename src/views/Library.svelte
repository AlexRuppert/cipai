<script lang="ts">
  import Flashcard from '@/components/Flashcard.svelte'
  import SearchInput from '@/components/SearchInput.svelte'
  import Spinner from '@/components/Spinner.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import {
    appendPage,
    emptyPage,
    loadFirstAndPage,
    PAGE_SIZE,
    removeItem,
    replaceItem,
  } from '@/lib/flashcard/pages'
  import { createLatest } from '@/lib/search/search-state'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { CalendarClock } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'
  import { throttle } from 'radashi'
  interface Props extends CustomElement {}
  type LibraryMode = 'all' | 'scheduled'

  let { class: className, ...rest }: Props = $props()

  const latestSearch = createLatest()
  const latestScheduled = createLatest()

  function setList(mode: LibraryMode, list: FlashcardDto.Output.Page) {
    results = { ...results, [mode]: list }
  }

  async function performSearch(query: string) {
    loadedQuery = query
    // a text search costs the server too much to run it twice
    await reload('all', latestSearch, !query)
  }

  async function loadScheduledFlashcards() {
    await reload('scheduled', latestScheduled, true)
  }

  function fetchCards(
    mode: LibraryMode,
    page: { offset?: number; limit?: number },
  ) {
    return mode === 'all'
      ? FlashcardsApi.getFlashcards(loadedQuery, page)
      : FlashcardsApi.getScheduledFlashcards(7, {
          offset: 0,
          limit: PAGE_SIZE,
          intervals: false,
          ...page,
        })
  }

  async function reload(
    mode: LibraryMode,
    latest: ReturnType<typeof createLatest>,
    showsFirstCards: boolean,
  ) {
    const isCurrent = latest.start()
    isLoading[mode] = true
    isCompleting[mode] = true
    setList(mode, emptyPage)

    function show(page: FlashcardDto.Output.Page) {
      if (!isCurrent()) return
      setList(mode, page)
      isLoading[mode] = false
    }
    if (showsFirstCards) {
      await loadFirstAndPage((limit) => fetchCards(mode, { limit }), show)
    } else {
      const page = await fetchCards(mode, {})
      if (page) show(page)
    }
    if (!isCurrent()) return
    isLoading[mode] = false
    isCompleting[mode] = false
  }

  async function loadMore() {
    const mode = libraryMode
    const list = results[mode]
    const page = await fetchCards(mode, { offset: list.items.length })
    // dropped if the list was reloaded or a card changed meanwhile
    if (page && results[mode] === list) setList(mode, appendPage(list, page))
  }

  function replaceFlashcard(updated: FlashcardDto.Output.Get) {
    setList('all', replaceItem(results.all, updated))
    setList('scheduled', replaceItem(results.scheduled, updated))
  }

  function dropFlashcard(id: number) {
    setList('all', removeItem(results.all, id))
    setList('scheduled', removeItem(results.scheduled, id))
  }

  const throttledSearch = throttle(
    { interval: 300, trailing: true },
    performSearch,
  )

  let libraryMode = $state<LibraryMode>('all')
  // raw: replaced as a whole, so that loadMore can tell whether it changed
  let results = $state.raw<Record<LibraryMode, FlashcardDto.Output.Page>>({
    all: emptyPage,
    scheduled: emptyPage,
  })
  let loadedQuery = ''
  let searchQuery = $state<string>('')

  let isLoading = $state<Record<LibraryMode, boolean>>({
    all: false,
    scheduled: false,
  })
  /** Until then, loading more would ask for what is already on its way. */
  let isCompleting = $state<Record<LibraryMode, boolean>>({
    all: false,
    scheduled: false,
  })
  let isSearching = $derived(isLoading[libraryMode])

  let displayResults = $derived(results[libraryMode].items)
  let total = $derived(results[libraryMode].total)

  performSearch('')
</script>

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden',
    'flex flex-col h-[calc(100%-1px)]',
    className,
  ]}
  {...rest}
>
  <div class="flex flex-col gap-2 p-2">
    <SegmentedControl
      defaultValue="all"
      class="max-w-sm w-full mx-auto"
      value={libraryMode}
      onValueChange={({ value }) => {
        libraryMode = value as LibraryMode
        if (libraryMode === 'scheduled') {
          loadScheduledFlashcards()
        }
      }}
    >
      <SegmentedControl.Control class="p-1">
        <SegmentedControl.Indicator />
        <SegmentedControl.Item
          value="all"
          title="All flashcards"
          aria-label="All flashcards"
        >
          <SegmentedControl.ItemText>
            <span class="flex items-center gap-2">All</span>
          </SegmentedControl.ItemText>
          <SegmentedControl.ItemHiddenInput />
        </SegmentedControl.Item>
        <SegmentedControl.Item
          value="scheduled"
          title="Scheduled review"
          aria-label="Scheduled review"
        >
          <SegmentedControl.ItemText>
            <span class="flex items-center gap-2">
              <CalendarClock class="size-4" />
              Scheduled
            </span>
          </SegmentedControl.ItemText>
          <SegmentedControl.ItemHiddenInput />
        </SegmentedControl.Item>
      </SegmentedControl.Control>
    </SegmentedControl>

    {#if libraryMode === 'all'}
      <SearchInput
        placeholder="Search library..."
        bind:searchQuery
        onSubmit={throttledSearch}
      />
    {/if}
  </div>
  <div class="flex flex-col gap-2 px-2 pb-2 relative flex-1 min-h-0">
    {#if isSearching}
      <Spinner class="place-self-center absolute" sizeClass="size-24"></Spinner>
    {/if}
    {#if displayResults.length > 0 && !isSearching}
      <p class="text-center text-sm opacity-50">
        {total} result{total > 1 ? 's' : ''} found
      </p>
    {/if}
    {#if !isSearching && displayResults.length === 0}
      <p class="text-center text-sm opacity-50">
        {libraryMode === 'scheduled'
          ? 'No flashcards are scheduled for review in the next 7 days.'
          : 'No flashcards found.'}
      </p>
    {/if}
    {#if !isSearching && displayResults.length > 0}
      <!-- only the cards on screen exist; each mode starts at the top -->
      {#key libraryMode}
        <div class="flex-1 min-h-0">
          <SvelteVirtualList
            items={displayResults}
            itemKey={(card) => card.id}
            defaultEstimatedItemHeight={380}
            bufferSize={3}
            onLoadMore={loadMore}
            hasMore={!isCompleting[libraryMode] &&
              displayResults.length < total}
          >
            {#snippet renderItem(result)}
              <Flashcard
                class="mb-2"
                flashcard={result}
                onChanged={replaceFlashcard}
                onRemoved={dropFlashcard}
              />
            {/snippet}
          </SvelteVirtualList>
        </div>
      {/key}
    {/if}
  </div>
</div>
