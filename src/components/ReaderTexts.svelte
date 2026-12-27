<!-- Where the reader starts: the texts of the user, to open, search or delete some. -->
<script lang="ts">
  import { ReaderApi } from '@/lib/api/reader'
  import { shortDate } from '@/lib/short-date'
  import {
    findTexts,
    MAX_SAVED_TEXTS,
    type SavedText,
  } from '@/lib/reader/saved-text'
  import {
    describeTextFilter,
    addedAt,
    isTextFiltered,
    matchesTextFilter,
    sortTexts,
    type TextFilter,
  } from '@/lib/reader/text-filter'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { textList } from '@/stores/reader'
  import { createLatest } from '@/lib/search/search-state'
  import { toggleSelected, type Selected } from '@/lib/selection'
  import { NO_ROOM, writing, writtenCount } from '@/stores/written-text'
  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'
  import Bot from '@lucide/svelte/icons/bot'
  import ListChecks from '@lucide/svelte/icons/list-checks'
  import Plus from '@lucide/svelte/icons/plus'
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import X from '@lucide/svelte/icons/x'
  import { isToday } from 'date-fns'
  import { untrack } from 'svelte'
  import ActionButton from './ActionButton.svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import FilterChip from './FilterChip.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import Notice from './Notice.svelte'
  import ReaderTextCard from './ReaderTextCard.svelte'
  import SearchInput from './SearchInput.svelte'
  import SelectionHeader from './SelectionHeader.svelte'
  import TextFilterPanel from './TextFilterPanel.svelte'
  import { toaster } from './Toaster.svelte'
  import WritingState from './WritingState.svelte'

  interface Props {
    /** The text that was opened last; it may be empty or not saved. */
    current: Pick<SavedText, 'id' | 'title' | 'text'>
    /** A text is being loaded to open it. */
    isOpening: boolean
    /** Null for the text that is not saved. */
    onOpen: (id: number | null) => void
    onNew: () => void
    onWrite: () => void
    onWriteDaily: () => void
    onSaveAgain: () => void
    /** All texts, after loading and after deleting one. */
    onTexts: (texts: ReaderDto.SavedText[]) => void
  }
  let {
    current,
    isOpening,
    onOpen,
    onNew,
    onWrite,
    onWriteDaily,
    onSaveAgain,
    onTexts,
  }: Props = $props()

  type Text = ReaderDto.SavedText
  type Row =
    | { key: string; text: Text; isDaily?: boolean }
    | { key: 'today' | 'unsaved'; text?: undefined }

  /** While typing, so that not every letter is a request. */
  const SEARCH_DELAY_MS = 200

  let texts = $state.raw<ReaderDto.SavedText[] | null>(null)
  let isLoading = $state<boolean>(false)
  let isPanelOpen = $state<boolean>(false)
  let deleting = $state.raw<{ ids: number[]; title: string } | null>(null)
  /** Null unless several texts are being selected. */
  let selected = $state.raw<Selected | null>(null)
  /** What the server found, and for which query. */
  let matches = $state.raw<{
    query: string
    texts: Map<number, ReaderDto.FoundText>
  } | null>(null)
  const latestLoad = createLatest()
  const latestSearch = createLatest()

  const query = $derived(textList.value.query.trim().slice(0, 200))
  const isOutdated = $derived(!!query && matches?.query !== query)
  const sort = $derived(textList.value.sort)
  const filter = $derived(textList.value.filter)
  const conditions = $derived(describeTextFilter(filter))
  const hasFilter = $derived(isTextFiltered(filter))
  const isLimited = $derived(!!query || hasFilter)
  const fitting = $derived(
    sortTexts(
      (texts ?? []).filter((text) => matchesTextFilter(text, filter)),
      sort,
    ),
  )
  /** With the place where the query is, instead of the beginning. */
  const found = $derived(
    query && matches
      ? fitting.flatMap((text): Text[] => {
          const match = matches!.texts.get(text.id)
          return match ? [{ ...text, ...match }] : []
        })
      : fitting,
  )
  const daily = $derived(texts?.find(({ isDaily }) => isDaily))
  /** Only on this device, so it is not among the others. */
  const unsaved = $derived(
    // nothing is known about it that a filter could look at
    current.id === null && current.text.trim() && !hasFilter
      ? findTexts([{ title: current.title, content: current.text }], query)[0]
      : undefined,
  )
  const count = $derived(found.length + (unsaved ? 1 : 0))
  const savedCount = $derived((texts?.length ?? 0) - (daily ? 1 : 0))
  const isNearlyFull = $derived(savedCount >= MAX_SAVED_TEXTS * 0.9)
  const chosenIds = $derived(
    found.flatMap(({ id }) => (selected?.has(id) ? [id] : [])),
  )
  const isDailyOld = $derived(!daily || !isToday(addedAt(daily)))
  const rows = $derived.by((): Row[] => {
    const rows: Row[] = []
    const isPlain = !isLimited && !selected
    const { isBusy, unsaved: isUnsaved } = writing.value
    if (isPlain && isDailyOld && !isBusy && !isUnsaved)
      rows.push({ key: 'today' })
    if (isPlain && daily)
      rows.push({ key: `${daily.id}`, text: daily, isDaily: true })
    if (unsaved && !selected) rows.push({ key: 'unsaved' })
    for (const text of found)
      if (!isPlain || !text.isDaily) rows.push({ key: `${text.id}`, text })
    return rows
  })

  function applyFilter(next: TextFilter) {
    textList.value.filter = next
  }

  function show(next: ReaderDto.SavedText[]) {
    texts = next
    onTexts(next)
  }

  async function load() {
    const isCurrent = latestLoad.start()
    isLoading = true
    const loaded = await ReaderApi.getTexts()
    if (!isCurrent()) return
    isLoading = false
    if (loaded) show(loaded)
  }

  async function remove(ids: number[]) {
    if (!(await ReaderApi.removeTexts(ids))) return false
    const isGone = new Set(ids)
    show((texts ?? []).filter(({ id }) => !isGone.has(id)))
    selected = null
    return true
  }

  function toggle(id: number) {
    if (selected) selected = toggleSelected(selected, id)
  }

  async function keep(id: number) {
    const result = await ReaderApi.keepText(id)
    if (result === 'full')
      toaster.error({ title: 'Not kept', description: NO_ROOM })
    if (result !== 'kept') return
    show(
      (texts ?? []).map((text) =>
        text.id === id ? { ...text, isDaily: false } : text,
      ),
    )
  }

  let searchTimer: ReturnType<typeof setTimeout> | undefined
  function search(wanted: string) {
    clearTimeout(searchTimer)
    const isCurrent = latestSearch.start()
    if (!wanted) {
      matches = null
      return
    }
    searchTimer = setTimeout(async () => {
      const found = await ReaderApi.searchTexts(wanted)
      if (found && isCurrent())
        matches = {
          query: wanted,
          texts: new Map(found.map((text) => [text.id, text])),
        }
    }, SEARCH_DELAY_MS)
  }

  // again when a new text has just been saved
  const currentId = $derived(current.id)
  $effect(() => {
    void currentId
    void writtenCount.value
    untrack(load)
    return () => latestLoad.start()
  })
  // also when the texts have changed
  $effect(() => {
    void texts
    search(query)
    return () => {
      clearTimeout(searchTimer)
      latestSearch.start()
    }
  })
</script>

<h1 class="sr-only">My texts</h1>
<div class="p-2 pb-1">
  <SearchInput
    placeholder={savedCount
      ? `Search ${savedCount} ${savedCount === 1 ? 'text' : 'texts'}`
      : 'Search your texts'}
    bind:searchQuery={textList.value.query}
    onSubmit={() => {}}
  />
</div>
<div class="mx-auto w-full max-w-5xl">
  <div class="flex flex-wrap gap-1.5 px-2">
    {#if selected}
      <SelectionHeader
        selected={new Set(chosenIds)}
        shown={found.map(({ id }) => id)}
        onSelect={(next) => (selected = next)}
        onStop={() => (selected = null)}
      />
      <ActionButton
        isDisabled={!chosenIds.length}
        onclick={() =>
          (deleting = {
            ids: chosenIds,
            title: found.find(({ id }) => id === chosenIds[0])!.heading,
          })}
      >
        <Trash2 class="size-4" />
        Delete
      </ActionButton>
    {:else}
      {#if texts?.length}
        <button
          type="button"
          class="btn-icon size-11 shrink-0 preset-tonal"
          aria-label="Filter and sort"
          title="Filter and sort"
          aria-haspopup="dialog"
          onclick={() => (isPanelOpen = true)}
        >
          <SlidersHorizontal class="size-4" />
        </button>
      {/if}
      <ActionButton onclick={onNew}>
        <Plus class="size-4" />
        New text
      </ActionButton>
      <ActionButton label="Write a text with AI" onclick={onWrite}>
        <Bot class="size-4" />
        Write
      </ActionButton>
      {#if texts?.length}
        <button
          type="button"
          class="btn-icon ml-auto size-11 shrink-0 hover:preset-tonal"
          aria-label="Select several texts"
          title="Select several texts"
          onclick={() => (selected = new Set())}
        >
          <ListChecks class="size-5" />
        </button>
      {/if}
    {/if}
  </div>
</div>
<div
  class="relative mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-1 px-2"
>
  {#if isLoading || isOpening || isOutdated}
    <LoadingBar />
  {/if}
  <p class="sr-only" aria-live="polite">
    {texts ? `${count} ${count === 1 ? 'text' : 'texts'}` : ''}
  </p>
  {#if texts && (isLimited || isNearlyFull)}
    <!-- a row only while there is something to say -->
    <div
      class="animate-rise-in flex shrink-0 flex-wrap items-center justify-center gap-x-1.5 text-sm"
    >
      <span class="px-1 py-1 opacity-60" aria-hidden={isLimited}>
        {#if isLimited}
          {count} {count === 1 ? 'text' : 'texts'}
        {:else}
          {savedCount} of {MAX_SAVED_TEXTS} texts
        {/if}
      </span>
      {#if !selected}
        {#each conditions as { label, without } (label)}
          <FilterChip
            isOn
            label={`Remove filter ${label}`}
            onclick={() => applyFilter(without)}
          >
            {label}
            <X class="size-3.5" />
          </FilterChip>
        {/each}
      {/if}
    </div>
  {/if}
  <WritingState {onSaveAgain} />
  {#if texts && rows.length > 0}
    <!-- only the cards on screen exist; each search and order starts at the top -->
    {#key `${matches?.query} ${sort} ${JSON.stringify(filter)}`}
      <div
        class={[
          'animate-rise-in min-h-0 flex-1 transition-opacity duration-150 motion-reduce:transition-none',
          isOutdated && 'opacity-50',
        ]}
      >
        <SvelteVirtualList
          items={rows}
          itemKey={(row) => row.key}
          defaultEstimatedItemHeight={104}
          bufferSize={5}
        >
          {#snippet renderItem({ key, ...row })}
            {#if row.text}
              {const { text } = $derived(row)}
              <ReaderTextCard
                title={text.heading}
                excerpt={text.excerpt}
                saved={text}
                label={text.isDaily
                  ? isToday(addedAt(text))
                    ? "Today's text"
                    : `Text of ${shortDate(addedAt(text))}`
                  : undefined}
                isCurrent={text.id === current.id}
                isSelected={selected?.has(text.id)}
                onOpen={() => (selected ? toggle(text.id) : onOpen(text.id))}
                onKeep={text.isDaily && !selected
                  ? () => keep(text.id)
                  : undefined}
                onDelete={selected
                  ? undefined
                  : () => (deleting = { ids: [text.id], title: text.heading })}
              />
            {:else if key === 'today'}
              <button
                type="button"
                class="card preset-tonal mb-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left"
                onclick={onWriteDaily}
              >
                <Bot class="size-5 shrink-0 text-violet-300" />
                <span class="min-w-0">
                  <span class="block">Write today's text</span>
                  <span class="block text-sm opacity-70">
                    {daily
                      ? 'Replaces the last one unless you keep it'
                      : 'AI uses your words and the choices of your last text'}
                  </span>
                </span>
              </button>
            {:else if unsaved}
              <ReaderTextCard
                title={unsaved.heading}
                excerpt={unsaved.excerpt}
                isCurrent
                onOpen={() => onOpen(null)}
              />
            {/if}
          {/snippet}
        </SvelteVirtualList>
      </div>
    {/key}
  {:else if isOutdated}
    <!-- the search is still running -->
  {:else if texts?.length && hasFilter}
    <Notice
      text={`No text ${query ? `matches “${query}” and` : 'fits'} these filters: ${conditions.map(({ label }) => label).join(', ')}.`}
      action="Clear filters"
      onAction={() => applyFilter({})}
    />
  {:else if texts && query}
    <Notice
      text={`Nothing found for “${query}”.`}
      action="Clear search"
      onAction={() => (textList.value.query = '')}
    />
  {:else if texts}
    <Notice
      text="You have no texts yet."
      action="Add a text"
      onAction={onNew}
    />
  {/if}
  {#if !texts && !isLoading}
    <Notice
      text="Your texts could not be loaded."
      action="Try again"
      onAction={load}
    />
  {/if}
</div>

{#if isPanelOpen}
  <TextFilterPanel
    {filter}
    {sort}
    total={count}
    onChange={applyFilter}
    onSort={(next) => (textList.value.sort = next)}
    onClose={() => (isPanelOpen = false)}
  />
{/if}

{#if deleting}
  {const { ids, title } = $derived(deleting)}
  {const isOne = $derived(ids.length === 1)}
  <ConfirmDialog
    title={isOne ? 'Delete this text?' : `Delete ${ids.length} texts?`}
    description={`${isOne ? `"${title.slice(0, 40)}" is deleted.` : 'They cannot be restored.'} Words that you added stay in your library.`}
    confirmLabel="Delete"
    onConfirm={() => remove(ids)}
    onClose={() => (deleting = null)}
  />
{/if}
