<script lang="ts">
  import Flashcard from '@/components/Flashcard.svelte'
  import LibraryFilterBar from '@/components/LibraryFilterBar.svelte'
  import LibraryFilterPanel from '@/components/LibraryFilterPanel.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import SearchInput from '@/components/SearchInput.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import SkillsDialog from '@/components/SkillsDialog.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import { CardList } from '@/lib/flashcard/card-list.svelte'
  import {
    changeFilter,
    describeConditions,
    isFiltered,
    keepKnownTags,
    SORT_LABELS,
    type CardFilter,
    type Sort,
  } from '@/lib/flashcard/filter'
  import type { Skill } from '@/lib/flashcard/directions'
  import { groupByDay } from '@/lib/flashcard/knowledge'
  import { isOutdated } from '@/lib/flashcard/outdated'
  import { PAGE_SIZE } from '@/lib/flashcard/pages'
  import { planPath } from '@/lib/flashcard/session-plan'
  import { pushWithQueryParams } from '@/lib/query-params'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { loadAnkiFile } from '@/lib/transfer/files'
  import { arrangeTags, mergeTags } from '@/lib/tags/arrange-tags'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { library, saveSort } from '@/stores/library'
  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'
  import { push } from 'svelte-spa-router'
  import {
    CalendarClock,
    Dumbbell,
    LibraryBig,
    SquareLibrary,
    X,
  } from '@lucide/svelte'

  interface Props extends CustomElement {}
  type LibraryMode = typeof library.value.mode

  let { class: className, ...rest }: Props = $props()

  const SCHEDULED_DAYS = 7

  const lists: Record<LibraryMode, CardList> = {
    all: new CardList((query) => FlashcardsApi.getFlashcards(query)),
    scheduled: new CardList((query) =>
      FlashcardsApi.getScheduledFlashcards(SCHEDULED_DAYS, {
        offset: 0,
        limit: PAGE_SIZE,
        intervals: false,
        ...query,
      }),
    ),
  }

  let isPanelOpen = $state<boolean>(false)
  let isChoosingSkills = $state<boolean>(false)
  /** In the order of the chips, which changes only while nobody looks at them. */
  let tags = $state.raw<TagDto.Output.Get[]>([])

  /** Set anew when the user returns, because the day headings depend on the time. */
  let returnedAt = $state.raw<Date>(new Date())
  let isGone = false
  $effect(() => () => {
    isGone = true
    lists.all.stop()
    lists.scheduled.stop()
  })

  const mode = $derived(library.value.mode)
  const filter = $derived(library.value.filter)
  const hasFilter = $derived(isFiltered(filter))
  const filterNames = $derived([
    ...describeConditions(filter).map(({ label }) => label),
    ...tags.filter((t) => filter.tagIds?.includes(t.id)).map((t) => t.name),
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
      !!filter.oftenForgotten &&
      !list.isOutdated &&
      total > dueCount,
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

  const load = () => list.load(currentQuery())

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
  }

  function applyFilter(next: CardFilter) {
    library.value.filter = next
    load()
  }

  function changeSort(next: Sort) {
    saveSort(next)
    load()
  }

  const sortTags = () => {
    tags = arrangeTags(tags, filter.tagIds ?? [])
  }

  async function loadTags() {
    const loaded = await TagsApi.load()
    if (!loaded || isGone) return
    tags = loaded
    const known = keepKnownTags(filter, loaded)
    if (known !== filter) applyFilter(known)
    sortTags()
  }

  function closePanel() {
    isPanelOpen = false
    sortTags()
  }

  async function applySkills(skills: Skill[]) {
    const count = await FlashcardsApi.setSkillsOfMany(shownWords(), skills)
    if (count !== null && !isGone) list.reload()
    return count !== null
  }

  /** The card stays, even if it no longer fits the filter, until the next load. */
  function replaceFlashcard(updated: FlashcardDto.Output.Get) {
    lists.all.replace(updated)
    lists.scheduled.replace(updated)
    tags = mergeTags(tags, updated.tags)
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
      list.reload()
  }

  load()
  loadTags()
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

{#snippet notice(text: string, action?: string, onAction?: () => void)}
  <div class="animate-rise-in flex flex-col items-center gap-4 pt-8">
    <p class="text-center opacity-70 wrap-anywhere">{text}</p>
    {#if action}
      <button
        type="button"
        class="btn preset-tonal rounded-full px-6"
        onclick={onAction}
      >
        {action}
      </button>
    {/if}
  </div>
{/snippet}

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg h-full overflow-hidden flex flex-col',
    className,
  ]}
  {...rest}
>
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
        onChange={applyFilter}
        onOpenPanel={() => (isPanelOpen = true)}
      />
    </div>
  {/if}
  <div
    class="flex flex-col gap-1 px-2 relative flex-1 min-h-0 w-full max-w-5xl mx-auto"
  >
    {#if list.isLoading}
      <LoadingBar />
    {/if}
    {#if list.hasFailed}
      {@render notice('Your words could not be loaded.', 'Try again', () =>
        list.reload(),
      )}
    {:else if list.page && (total > 0 || hasFilter)}
      <div class="flex h-8 shrink-0 items-center justify-center gap-1 text-sm">
        <p class="opacity-60" aria-live="polite">
          {total}
          {total === 1
            ? 'word'
            : 'words'}{#if list.shown.sort && list.shown.sort !== 'added'},
            {SORT_LABELS[list.shown.sort].toLowerCase()}{/if}
        </p>
        {#if (filter.tagIds?.length ?? 0) > 1}
          <button
            type="button"
            class="animate-rise-in h-11 px-2 text-primary-400"
            aria-label={filter.allTags
              ? 'Words with all chosen tags. Show those with any'
              : 'Words with any chosen tag. Show only those with all'}
            onclick={() =>
              applyFilter(changeFilter(filter, { allTags: !filter.allTags }))}
          >
            {filter.allTags ? 'All' : 'Any'} of {filter.tagIds?.length} tags
          </button>
        {/if}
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
    {#if (dueCount > 0 && (hasFilter || list.shown.phraseQuery)) || canPractice}
      <div class="animate-rise-in flex shrink-0 justify-center gap-2 pb-1">
        {#if dueCount > 0}
          {@render sessionButton(`Review these: ${dueCount} due`, false)}
        {/if}
        {#if canPractice}
          {@render sessionButton('Practice', true)}
        {/if}
      </div>
    {/if}
    {#if rows.length > 0}
      <!-- only the cards on screen exist; each mode and filter starts at the top -->
      {#key `${mode} ${list.shownKey}`}
        <div
          class={[
            'flex-1 min-h-0 transition-opacity duration-150 motion-reduce:transition-none',
            list.isOutdated && 'opacity-50',
          ]}
        >
          <SvelteVirtualList
            items={rows}
            itemKey={(row) => row.card.id}
            defaultEstimatedItemHeight={280}
            bufferSize={3}
            onLoadMore={() => list.loadMore()}
            hasMore={list.hasMore}
          >
            {#snippet renderItem({ card, heading })}
              {#if heading}
                <h2 class="px-1 pt-2 pb-1 text-sm font-medium opacity-70">
                  {heading}
                </h2>
              {/if}
              <Flashcard
                class="mb-2"
                flashcard={card}
                onChanged={replaceFlashcard}
                onRemoved={dropFlashcard}
              />
            {/snippet}
          </SvelteVirtualList>
        </div>
      {/key}
    {:else if list.page && !list.isOutdated}
      {const text = $derived(list.shown.phraseQuery)}
      {#if hasFilter}
        {@render notice(
          `No ${mode === 'all' ? 'word' : 'scheduled word'} ${text ? `matches “${text}” and` : 'fits'} these filters: ${filterNames.join(', ')}.`,
          'Clear filters',
          () => applyFilter({}),
        )}
      {:else if text && mode === 'all'}
        {@render notice(
          `Nothing found for “${text}”.`,
          'Search the dictionary',
          () => pushWithQueryParams('/search', { q: text }),
        )}
      {:else if text}
        {@render notice(`Nothing scheduled matches “${text}”.`)}
      {:else if mode === 'all'}
        {@render notice('Your library is empty.', 'Find words to add', () =>
          pushWithQueryParams('/search'),
        )}
      {:else}
        {@render notice(`Nothing is due in the next ${SCHEDULED_DAYS} days.`)}
      {/if}
    {/if}
  </div>
</div>

{#if isPanelOpen}
  <LibraryFilterPanel
    {filter}
    {tags}
    sort={mode === 'all' ? library.value.sort : undefined}
    total={list.isLoading || !list.page ? null : total}
    onChange={applyFilter}
    onSort={changeSort}
    onChooseSkills={mode === 'all'
      ? () => {
          closePanel()
          isChoosingSkills = true
        }
      : undefined}
    onLoadFile={mode === 'all' ? () => loadAnkiFile(list.shown) : undefined}
    onClose={closePanel}
  />
{/if}

{#if isChoosingSkills}
  <SkillsDialog
    {total}
    onApply={applySkills}
    onClose={() => (isChoosingSkills = false)}
  />
{/if}
