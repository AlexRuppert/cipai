<script lang="ts">
  import BulkTagging from '@/components/BulkTagging.svelte'
  import CompactCard from '@/components/CompactCard.svelte'
  import Flashcard from '@/components/Flashcard.svelte'
  import LibraryFilterBar from '@/components/LibraryFilterBar.svelte'
  import LibraryFilterPanel from '@/components/LibraryFilterPanel.svelte'
  import LibrarySelection from '@/components/LibrarySelection.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import SearchInput from '@/components/SearchInput.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import SelectionHeader from '@/components/SelectionHeader.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import {
    describeConditions,
    describeLists,
    describeTags,
    isFiltered,
    keepKnownLists,
    keepKnownTags,
    SORT_LABELS,
    type CardFilter,
    type Sort,
  } from '@/lib/flashcard/filter'
  import { isExcluded } from '@/lib/flashcard/directions'
  import { groupByDay } from '@/lib/flashcard/knowledge'
  import { isOutdated } from '@/lib/flashcard/outdated'
  import { canBePracticed } from '@/lib/flashcard/practice'
  import { planPath } from '@/lib/flashcard/session-plan'
  import { pushWithQueryParams } from '@/lib/query-params'
  import { alignRow, readPlace } from '@/lib/row-place'
  import { createLatest } from '@/lib/search/search-state'
  import { countHidden, toggleSelected, type Selected } from '@/lib/selection'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { arrangeTags, mergeTags } from '@/lib/tags/arrange-tags'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { bulkTagging } from '@/stores/bulk-tagging'
  import {
    library,
    libraryPlace,
    openLists,
    saveSort,
    SCHEDULED_DAYS,
    showOnly,
  } from '@/stores/library'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'
  import { sleep } from 'radashi'
  import { tick, untrack } from 'svelte'
  import { push } from 'svelte-spa-router'
  import CalendarClock from '@lucide/svelte/icons/calendar-clock'
  import Dumbbell from '@lucide/svelte/icons/dumbbell'
  import LibraryBig from '@lucide/svelte/icons/library-big'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import SquareLibrary from '@lucide/svelte/icons/square-library'
  import X from '@lucide/svelte/icons/x'

  interface Props extends CustomElement {}
  type LibraryMode = typeof library.value.mode

  let { class: className, ...rest }: Props = $props()

  const lists = openLists(currentQuery())

  let isPanelOpen = $state<boolean>(false)
  /** Null unless words are being selected. Stays when other words are searched for. */
  let selected = $state.raw<Selected | null>(null)
  /** All words that fit, also those not loaded yet, while words are being selected. */
  let shownIds = $state.raw<number[] | null>(null)
  const latestIds = createLatest()
  let virtualList = $state<{
    scroll: (to: {
      index: number
      smoothScroll: boolean
      shouldThrowOnBounds: boolean
      align: 'top'
    }) => Promise<void>
  }>()
  /** The first row on the screen, or a few before it. */
  let firstRow = 0
  let isTagging = $state<boolean>(false)
  let tags = $state.raw<TagDto.Output.Get[]>([])

  /** Set anew when the user returns, because the day headings depend on the time. */
  let returnedAt = $state.raw<Date>(new Date())
  let isGone = false
  $effect(() => () => {
    isGone = true
    lists.all.stop()
    lists.scheduled.stop()
    latestIds.start()
  })

  const mode = $derived(library.value.mode)
  const filter = $derived(library.value.filter)
  const hasFilter = $derived(isFiltered(filter))
  const knownLists = $derived(wordLists.value ?? [])
  const filterNames = $derived([
    ...describeConditions(filter).map(({ label }) => label),
    ...describeTags(filter, tags),
    ...describeLists(filter, knownLists),
  ])
  const list = $derived(lists[mode])
  const total = $derived(list.page?.total ?? 0)
  const rows = $derived.by(() => {
    const cards = list.page?.items ?? []
    void returnedAt
    return mode === 'scheduled'
      ? groupByDay(cards, new Date(), list.shown.skill)
      : cards.map((card) => ({ card, heading: null }))
  })
  const dueCount = $derived(list.isOutdated ? 0 : (list.page?.due ?? 0))
  const canPractice = $derived(
    mode === 'all' &&
      (!!filter.oftenForgotten || !!filter.tagIds?.length) &&
      !list.isOutdated &&
      !!list.page?.items.some(({ directions }) =>
        canBePracticed(directions, returnedAt),
      ),
  )
  /** A run that goes on or waits for the user is always in reach. */
  const canTag = $derived(
    mode === 'all' && (!!bulkTagging.value || (!!filter.untagged && total > 0)),
  )
  const isEmptyLibrary = $derived(
    mode === 'all' &&
      !!list.page &&
      !total &&
      !list.shown.phraseQuery &&
      !isFiltered(filter),
  )

  function currentQuery() {
    const { mode, text, filter, sort } = library.value
    return {
      ...(text.trim() && { phraseQuery: text.trim() }),
      ...filter,
      ...(mode === 'all' && { sort }),
    }
  }

  function load() {
    loadIds()
    return list.load(currentQuery())
  }

  function reload() {
    loadIds()
    return list.reload()
  }

  async function loadIds() {
    if (!selected) return
    const isCurrent = latestIds.start()
    shownIds = null
    const { sort: _, ...query } = currentQuery()
    const loaded = await FlashcardsApi.getIds({
      ...query,
      ...(mode === 'scheduled' && { dueInDays: SCHEDULED_DAYS }),
    })
    if (isCurrent()) shownIds = loaded
  }

  const listKey = $derived(`${mode} ${list.shownKey}`)
  /** Where the user left; null once the library is there. */
  let returningTo = $state.raw(
    libraryPlace.value?.list === untrack(() => listKey)
      ? libraryPlace.value
      : null,
  )
  const PLACE_INTERVAL_MS = 100
  const MAX_RETURN_MS = 500

  /** Remembers the place while the user scrolls: when the library is left, its rows are gone already. */
  function keepPlace(element: HTMLElement) {
    const list = untrack(() => listKey)
    const start = untrack(() => returningTo)
    libraryPlace.value = start
    if (start) goBackTo(start, element)
    let timer: ReturnType<typeof setTimeout> | undefined
    const handleScroll = () => {
      timer ??= setTimeout(() => {
        timer = undefined
        if (returningTo) return
        const place = readPlace(element)
        const id = place && rows[place.index]?.card.id
        // the short rows for selecting have another height
        const inset = selected ? 0 : (place?.inset ?? 0)
        libraryPlace.value = place && id ? { ...place, inset, list, id } : null
      }, PLACE_INTERVAL_MS)
    }
    // scrolling does not bubble
    element.addEventListener('scroll', handleScroll, { capture: true })
    return () => {
      clearTimeout(timer)
      element.removeEventListener('scroll', handleScroll, { capture: true })
    }
  }

  async function goBackTo(
    { id, inset }: NonNullable<typeof returningTo>,
    element: HTMLElement,
  ) {
    await tick()
    const index = rows.findIndex(({ card }) => card.id === id)
    if (index >= 0) {
      const scrolled = virtualList?.scroll({
        index,
        smoothScroll: false,
        shouldThrowOnBounds: false,
        align: 'top',
      })
      // whatever happens, the cards must not stay hidden
      await Promise.race([scrolled, sleep(MAX_RETURN_MS)])
      alignRow(element, { index, inset })
    }
    returningTo = null
  }

  /** The rows get another height, so the list is built anew, but at the same words. */
  async function changeSelecting(next: Selected | null, row = firstRow) {
    selected = next
    if (next) loadIds()
    else latestIds.start()
    await tick()
    if (row > 0)
      await virtualList?.scroll({
        index: row,
        smoothScroll: false,
        shouldThrowOnBounds: false,
        align: 'top',
      })
  }

  const startSelecting = (id: number) =>
    changeSelecting(
      new Set([id]),
      rows.findIndex(({ card }) => card.id === id),
    )

  /** Which words are shown, in any order. */
  function shownWords() {
    const { sort: _, ...conditions } = list.shown
    return conditions
  }

  /** Asks only the words that are shown. */
  function startSession(isPractice: boolean) {
    const { phraseQuery } = list.shown
    push(
      planPath({
        only: shownWords(),
        names: [...filterNames, ...(phraseQuery ? [`“${phraseQuery}”`] : [])],
        ...(isPractice && { isPractice }),
      }),
    )
  }

  function changeMode(next: LibraryMode) {
    if (next === mode) return
    library.value.mode = next
    // what is due changes with time
    if (next === 'scheduled' || !list.has(currentQuery())) load()
    else loadIds()
  }

  function applyFilter(next: CardFilter) {
    library.value.filter = next
    load()
  }

  function changeSort(next: Sort) {
    saveSort(next)
    load()
  }

  function openTag({ id }: { id: number }) {
    showOnly({ tagIds: [id] })
    load()
  }

  async function loadTags() {
    const loaded = await TagsApi.load()
    if (!loaded || isGone) return
    tags = arrangeTags(loaded)
    const known = keepKnownTags(filter, loaded)
    if (known !== filter) applyFilter(known)
  }

  async function loadLists() {
    if (!(await loadWordLists()) || isGone || !wordLists.value) return
    const known = keepKnownLists(filter, wordLists.value)
    if (known !== filter) applyFilter(known)
  }

  function handleChanged() {
    if (isGone) return
    reload()
    loadTags()
  }

  function handleRemoved() {
    changeSelecting(null)
    handleChanged()
  }

  /**
   * The card stays, even if it no longer fits the filter, until the next load. Only an
   * excluded word has no day to stay under in the scheduled view.
   */
  function replaceFlashcard(updated: FlashcardDto.Output.Get) {
    lists.all.replace(updated)
    if (isExcluded(updated.directions)) lists.scheduled.remove(updated.id)
    else lists.scheduled.replace(updated)
    tags = arrangeTags(mergeTags(tags, updated.tags))
  }

  function dropFlashcard(id: number) {
    lists.all.remove(id)
    lists.scheduled.remove(id)
  }

  /** The app can stay open for days; what is due and the names of days change. */
  function handleReturn() {
    if (document.visibilityState !== 'visible') return
    returnedAt = new Date()
    if (list.hasFailed || (!list.isLoading && isOutdated(list.loadedAt)))
      reload()
  }

  load()
  loadTags()
  loadLists()
</script>

<svelte:window onfocus={handleReturn} ononline={handleReturn} />
<svelte:document onvisibilitychange={handleReturn} />

{#snippet modeSwitch()}
  <SearchModeSwitch
    value={mode}
    options={[
      { value: 'all', label: 'All', icon: LibraryBig },
      { value: 'scheduled', label: 'Scheduled', icon: CalendarClock },
    ]}
    onChange={changeMode}
  />
{/snippet}

{#snippet sessionButton(label: string, isPractice: boolean)}
  {const Icon = $derived(isPractice ? Dumbbell : SquareLibrary)}
  <button
    type="button"
    class="btn preset-tonal-primary h-11 rounded-full px-4 text-sm"
    onclick={() => startSession(isPractice)}
  >
    <Icon class="size-4" />
    {label}
  </button>
{/snippet}

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg h-full overflow-hidden flex flex-col',
    className,
  ]}
  {...rest}
>
  <h1 class="sr-only">Library</h1>
  <div class="p-2 pb-1">
    <SearchInput
      placeholder={mode === 'all' ? 'Search library' : 'Search scheduled'}
      bind:searchQuery={library.value.text}
      onSubmit={(text) => {
        library.value.text = text
        load()
      }}
      leading={modeSwitch}
    />
  </div>
  {#if !isEmptyLibrary}
    <div class="w-full max-w-5xl mx-auto">
      <LibraryFilterBar
        {filter}
        {tags}
        lists={knownLists}
        excluded={mode === 'all' ? list.page?.excluded : 0}
        onChange={applyFilter}
        onOpenPanel={() => (isPanelOpen = true)}
        onSelect={!selected && total > 0
          ? () => changeSelecting(new Set())
          : undefined}
      />
    </div>
  {/if}
  <div
    class="flex flex-col gap-1 px-2 relative flex-1 min-h-0 w-full max-w-5xl mx-auto"
  >
    {#if list.isLoading}
      <LoadingBar />
    {/if}
    {#if selected}
      <div class="flex shrink-0 flex-wrap gap-1.5 pt-1.5 pb-1">
        <SelectionHeader
          {selected}
          shown={shownIds}
          onSelect={(next) => (selected = next)}
          onStop={() => changeSelecting(null)}
        />
      </div>
    {/if}
    {#if list.hasFailed}
      <Notice
        text="Your words could not be loaded."
        action="Try again"
        onAction={reload}
      />
    {:else if list.page && (total > 0 || hasFilter) && !selected}
      <div class="flex h-8 shrink-0 items-center justify-center gap-1 text-sm">
        <p class="opacity-60" aria-live="polite">
          {total}
          {total === 1
            ? 'word'
            : 'words'}{#if list.shown.sort && list.shown.sort !== 'added'},
            {SORT_LABELS[list.shown.sort].toLowerCase()}{/if}
        </p>
        {#if hasFilter && total > 0}
          <button
            type="button"
            class="animate-rise-in flex h-11 items-center gap-1 px-2 text-primary-400"
            onclick={() => applyFilter({})}
          >
            <X class="size-3.5" />
            Clear filters
          </button>
        {/if}
      </div>
    {/if}
    {#if !selected && ((dueCount > 0 && (hasFilter || list.shown.phraseQuery)) || canPractice || canTag)}
      <div
        class="animate-rise-in flex shrink-0 flex-wrap justify-center gap-2 pb-1"
      >
        {#if dueCount > 0}
          {@render sessionButton(`Review these: ${dueCount} due`, false)}
        {/if}
        {#if canPractice}
          {@render sessionButton('Practice', true)}
        {/if}
        {#if canTag}
          <button
            type="button"
            class="btn preset-tonal h-11 rounded-full px-4 text-sm text-violet-200"
            onclick={() => (isTagging = true)}
          >
            <Sparkles class="size-4" />
            {#if !bulkTagging.value}
              Tag with AI
            {:else if bulkTagging.value.isBusy}
              Tagging…
            {:else}
              Review tags
            {/if}
          </button>
        {/if}
      </div>
    {/if}
    {#if rows.length > 0}
      <!-- only the cards on screen exist; each mode and filter starts at the top -->
      {#key `${!!selected} ${listKey}`}
        <div
          class={[
            'flex-1 min-h-0 transition-opacity duration-150 motion-reduce:transition-none',
            list.isOutdated && 'opacity-50',
            returningTo && 'opacity-0',
          ]}
          {@attach keepPlace}
        >
          <SvelteVirtualList
            bind:this={virtualList}
            items={rows}
            itemKey={(row) => row.card.id}
            defaultEstimatedItemHeight={selected ? 60 : 280}
            bufferSize={selected ? 10 : 3}
            onRangeChange={({ start, atTop }) =>
              (firstRow = atTop ? 0 : start + (selected ? 10 : 3))}
            onLoadMore={() => list.loadMore()}
            hasMore={list.hasMore}
          >
            {#snippet renderItem({ card, heading })}
              {#if heading}
                <h2 class="heading-band mt-1 mb-2">
                  {heading}
                </h2>
              {/if}
              {#if selected}
                <CompactCard
                  flashcard={card}
                  isSelected={selected.has(card.id)}
                  onToggle={() =>
                    (selected = selected && toggleSelected(selected, card.id))}
                />
              {:else}
                <Flashcard
                  class="mb-2"
                  flashcard={card}
                  onChanged={replaceFlashcard}
                  onRemoved={dropFlashcard}
                  onSelect={() => startSelecting(card.id)}
                  onOpenTag={openTag}
                />
              {/if}
            {/snippet}
          </SvelteVirtualList>
        </div>
      {/key}
    {:else if list.page && !list.isOutdated}
      {const text = $derived(list.shown.phraseQuery)}
      {#if hasFilter}
        <Notice
          text={`No ${mode === 'all' ? 'word' : 'scheduled word'} ${text ? `matches “${text}” and` : 'fits'} these filters: ${filterNames.join(', ')}.`}
          action="Clear filters"
          onAction={() => applyFilter({})}
        />
      {:else if text && mode === 'all'}
        <Notice
          text={`Nothing found for “${text}”.`}
          action="Search the dictionary"
          onAction={() => pushWithQueryParams('/search', { q: text })}
        />
      {:else if text}
        <Notice
          text={`Nothing scheduled matches “${text}”.`}
          action="Search all words"
          onAction={() => changeMode('all')}
        />
      {:else if mode === 'all'}
        <Notice
          text="Your library is empty."
          action="Find words to add"
          onAction={() => pushWithQueryParams('/search')}
        />
      {:else}
        <Notice
          text={`Nothing is due in the next ${SCHEDULED_DAYS} days.`}
          action="Show all words"
          onAction={() => changeMode('all')}
        />
      {/if}
    {/if}
  </div>
  {#if selected}
    <LibrarySelection
      ids={[...selected]}
      hidden={shownIds ? countHidden(selected, shownIds) : 0}
      {tags}
      sort={library.value.sort}
      onChanged={handleChanged}
      onRemoved={handleRemoved}
    />
  {/if}
</div>

{#if isPanelOpen}
  <LibraryFilterPanel
    {filter}
    {tags}
    lists={knownLists}
    sort={mode === 'all' ? library.value.sort : undefined}
    total={list.isLoading || !list.page ? null : total}
    onChange={applyFilter}
    onSort={changeSort}
    onClose={() => (isPanelOpen = false)}
  />
{/if}

{#if isTagging}
  <BulkTagging
    cards={shownWords()}
    {tags}
    onApplied={handleChanged}
    onClose={() => (isTagging = false)}
  />
{/if}
