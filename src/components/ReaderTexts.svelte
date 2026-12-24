<!-- Where the reader starts: the texts of the user, to open, search or delete one. -->
<script lang="ts">
  import { ReaderApi } from '@/lib/api/reader'
  import {
    findTexts,
    MAX_SAVED_TEXTS,
    type SavedText,
  } from '@/lib/reader/saved-text'
  import {
    describeTextFilter,
    isTextFiltered,
    matchesTextFilter,
    type TextFilter,
  } from '@/lib/reader/text-filter'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { textList } from '@/stores/reader'
  import { createLatest } from '@/lib/search/search-state'
  import { Plus, SlidersHorizontal, X } from '@lucide/svelte'
  import { untrack } from 'svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import FilterChip from './FilterChip.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import Notice from './Notice.svelte'
  import ReaderTextCard from './ReaderTextCard.svelte'
  import SearchInput from './SearchInput.svelte'
  import TextFilterPanel from './TextFilterPanel.svelte'

  interface Props {
    /** The text that was opened last; it may be empty or not saved. */
    current: Pick<SavedText, 'id' | 'title' | 'text'>
    onOpen: (content: string, id: number | null, title: string | null) => void
    onNew: () => void
    /** All texts, after loading and after deleting one. */
    onTexts: (texts: ReaderDto.SavedText[]) => void
  }
  let { current, onOpen, onNew, onTexts }: Props = $props()

  let texts = $state.raw<ReaderDto.SavedText[] | null>(null)
  let isLoading = $state<boolean>(false)
  let isPanelOpen = $state<boolean>(false)
  let deleting = $state.raw<{ id: number; title: string } | null>(null)
  const latestLoad = createLatest()

  const query = $derived(textList.value.query)
  const filter = $derived(textList.value.filter)
  const conditions = $derived(describeTextFilter(filter))
  const hasFilter = $derived(isTextFiltered(filter))
  const fitting = $derived(
    (texts ?? []).filter((text) => matchesTextFilter(text, filter)),
  )
  const found = $derived(findTexts(fitting, query))
  /** Only on this device, so it is not among the others. */
  const unsaved = $derived(
    // nothing is known about it that a filter could look at
    current.id === null && current.text.trim() && !hasFilter
      ? findTexts([{ title: current.title, content: current.text }], query)[0]
      : undefined,
  )
  const count = $derived(found.length + (unsaved ? 1 : 0))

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

  async function remove(id: number) {
    if (!(await ReaderApi.removeText(id))) return false
    show((texts ?? []).filter((text) => text.id !== id))
    return true
  }

  // again when a new text has just been saved
  const currentId = $derived(current.id)
  $effect(() => {
    void currentId
    untrack(load)
    return () => latestLoad.start()
  })
</script>

<h1 class="sr-only">My texts</h1>
<div class="p-2 pb-1">
  <SearchInput
    placeholder="Search your texts"
    bind:searchQuery={textList.value.query}
    onSubmit={() => {}}
  />
</div>
<div class="mx-auto w-full max-w-5xl">
  <div
    class="flex gap-1.5 overflow-x-auto overscroll-x-contain px-2 [scrollbar-width:none]"
  >
    <FilterChip onclick={onNew}>
      <Plus class="size-4" />
      New text
    </FilterChip>
    {#if texts?.length}
      <FilterChip onclick={() => (isPanelOpen = true)}>
        <SlidersHorizontal class="size-4" />
        Filter
      </FilterChip>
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
</div>
<div
  class="relative mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-1 px-2"
>
  {#if isLoading}
    <LoadingBar />
  {/if}
  {#if texts}
    <div class="flex h-8 shrink-0 items-center justify-center gap-1 text-sm">
      <p class="opacity-60" aria-live="polite">
        {#if query.trim() || hasFilter}
          {count} {count === 1 ? 'text' : 'texts'}
        {:else}
          {texts.length} of {MAX_SAVED_TEXTS} texts
        {/if}
      </p>
      {#if hasFilter && count > 0}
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
  {#if count > 0}
    <ul class="animate-rise-in min-h-0 flex-1 overflow-y-auto">
      {#if unsaved}
        <ReaderTextCard
          title={unsaved.heading}
          excerpt={unsaved.excerpt}
          isCurrent
          onOpen={() => onOpen(current.text, null, current.title)}
        />
      {/if}
      {#each found as text (text.id)}
        <ReaderTextCard
          title={text.heading}
          excerpt={text.excerpt}
          saved={text}
          isCurrent={text.id === current.id}
          onOpen={() => onOpen(text.content, text.id, text.title)}
          onDelete={() => (deleting = { id: text.id, title: text.heading })}
        />
      {/each}
    </ul>
  {:else if texts?.length && hasFilter}
    <Notice
      text={`No text ${query.trim() ? `matches “${query.trim()}” and` : 'fits'} these filters: ${conditions.map(({ label }) => label).join(', ')}.`}
      action="Clear filters"
      onAction={() => applyFilter({})}
    />
  {:else if texts && query.trim()}
    <Notice
      text={`Nothing found for “${query.trim()}”.`}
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
    total={count}
    onChange={applyFilter}
    onClose={() => (isPanelOpen = false)}
  />
{/if}

{#if deleting}
  {const { id, title } = $derived(deleting)}
  <ConfirmDialog
    title="Delete this text?"
    description={`"${title.slice(0, 40)}" is deleted. Words that you added stay in your library.`}
    confirmLabel="Delete"
    onConfirm={() => remove(id)}
    onClose={() => (deleting = null)}
  />
{/if}
