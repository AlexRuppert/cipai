<!-- The texts that the user keeps, to open, search or delete one. -->
<script lang="ts">
  import { ReaderApi } from '@/lib/api/reader'
  import { findTexts, MAX_SAVED_TEXTS } from '@/lib/reader/saved-text'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { Plus, Trash2, X } from '@lucide/svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import Notice from './Notice.svelte'
  import SearchInput from './SearchInput.svelte'

  interface Props {
    /** The text that is open. */
    currentId: number | null
    onOpen: (text: ReaderDto.SavedText) => void
    onNew: () => void
    /** All texts, after loading and after deleting one. */
    onTexts: (texts: ReaderDto.SavedText[]) => void
    /** Goes back to the text that is open. */
    onClose?: () => void
  }
  let { currentId, onOpen, onNew, onTexts, onClose }: Props = $props()

  let texts = $state.raw<ReaderDto.SavedText[] | null>(null)
  let isLoading = $state<boolean>(false)
  let query = $state<string>('')
  let deleting = $state.raw<{ id: number; title: string } | null>(null)

  const found = $derived(findTexts(texts ?? [], query))

  function show(next: ReaderDto.SavedText[]) {
    texts = next
    onTexts(next)
  }

  async function load() {
    isLoading = true
    const loaded = await ReaderApi.getTexts()
    isLoading = false
    if (loaded) show(loaded)
  }

  async function remove(id: number) {
    if (!(await ReaderApi.removeText(id))) return false
    show((texts ?? []).filter((text) => text.id !== id))
    return true
  }

  load()
</script>

{#if isLoading}
  <LoadingBar />
{/if}

<section
  class="animate-rise-in mx-auto flex h-full w-full max-w-2xl flex-col"
  aria-label="My texts"
>
  <div class="flex items-center gap-1 px-3 pt-1">
    <h1 class="flex-1 text-lg font-medium">
      My texts
      {#if texts}
        <span class="text-sm font-normal opacity-60">
          {texts.length} of {MAX_SAVED_TEXTS}
        </span>
      {/if}
    </h1>
    <button
      type="button"
      class="btn preset-filled-primary-500 h-11"
      onclick={onNew}
    >
      <Plus class="size-4" />
      New text
    </button>
    {#if onClose}
      <button
        type="button"
        class="btn-icon size-11 shrink-0"
        aria-label="Back to the text"
        title="Back to the text"
        onclick={onClose}
      >
        <X class="size-5" />
      </button>
    {/if}
  </div>

  {#if texts?.length}
    <div class="px-2 py-2">
      <SearchInput
        placeholder="Search your texts"
        bind:searchQuery={query}
        onSubmit={() => {}}
      />
    </div>
    <ul class="min-h-0 flex-1 divide-y divide-surface-500/20 overflow-y-auto">
      {#each found as text (text.id)}
        <li
          class={[
            'flex items-center',
            text.id === currentId && 'bg-primary-500/15',
          ]}
        >
          <button
            type="button"
            class="min-h-14 min-w-0 flex-1 py-2 pl-3 text-left"
            aria-current={text.id === currentId || undefined}
            onclick={() => onOpen(text)}
          >
            <span class="block truncate text-lg" lang="zh">{text.title}</span>
            {#if text.excerpt}
              <span class="block truncate text-sm opacity-60" lang="zh">
                {text.excerpt}
              </span>
            {/if}
          </button>
          <button
            type="button"
            class="btn-icon size-11 shrink-0 opacity-60"
            aria-label={`Delete ${text.title.slice(0, 20)}`}
            title="Delete"
            aria-haspopup="dialog"
            onclick={() => (deleting = text)}
          >
            <Trash2 class="size-4" />
          </button>
        </li>
      {:else}
        <li><Notice text="No text has this." /></li>
      {/each}
    </ul>
  {:else if texts}
    <Notice text="You have no texts yet." />
  {:else if !isLoading}
    <Notice
      text="Your texts could not be loaded."
      action="Try again"
      onAction={load}
    />
  {/if}
</section>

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
