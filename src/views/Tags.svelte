<script lang="ts">
  import ChoiceSheet from '@/components/ChoiceSheet.svelte'
  import ConfirmDialog, {
    type Confirmation,
  } from '@/components/ConfirmDialog.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import SearchInput from '@/components/SearchInput.svelte'
  import SelectionBar from '@/components/SelectionBar.svelte'
  import SelectionHeader from '@/components/SelectionHeader.svelte'
  import SelectMark from '@/components/SelectMark.svelte'
  import TagDialog from '@/components/TagDialog.svelte'
  import UndoLine from '@/components/UndoLine.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import { toggleSelected, type Selected } from '@/lib/selection'
  import { findTags, tagLabel } from '@/lib/tags/arrange-tags'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { showOnly } from '@/stores/library'
  import { allTags, loadTags } from '@/stores/tags'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import ListChecks from '@lucide/svelte/icons/list-checks'
  import Merge from '@lucide/svelte/icons/merge'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Plus from '@lucide/svelte/icons/plus'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import { push } from 'svelte-spa-router'

  type Tag = TagDto.Output.Get

  let isLoading = $state<boolean>(false)
  let hasFailed = $state<boolean>(false)
  let query = $state<string>('')
  const all = $derived(allTags.value ?? [])
  const wanted = $derived(query.trim())
  const shown = $derived(findTags(all, wanted))

  /** `tag` is null for a new one. */
  let dialog = $state.raw<{ tag: Tag | null } | null>(null)
  let confirmation = $state.raw<Confirmation | null>(null)
  interface Change {
    /** Deleted, with the words that had them. */
    tags: TagDto.Input.Assign['tags']
    /** For a merge: the tag that stayed, and the words that got it. */
    into?: { tag: Tag; added: number[] }
  }
  /** The last deletion or merge, until it is undone. */
  let last = $state.raw<Change | null>(null)
  /** Null unless tags are being selected. */
  let selected = $state.raw<Selected | null>(null)
  let isMerging = $state<boolean>(false)
  /** Also those of another search. Those that are gone since do not count. */
  const chosen = $derived(all.filter(({ id }) => selected?.has(id)))
  let isRestoring = $state<boolean>(false)

  async function load() {
    isLoading = true
    hasFailed = !(await loadTags())
    isLoading = false
  }

  function showWords(tag: Tag) {
    showOnly({ tagIds: [tag.id] })
    push('/library')
  }

  const describe = (chosen: { name: string }[]) =>
    chosen.length === 1 ? `“${chosen[0]!.name}”` : `${chosen.length} tags`

  async function undoDelete() {
    if (isRestoring || !last) return
    isRestoring = true
    const { tags, into } = last
    if (!tags.length || (await TagsApi.assignToCards(tags))) {
      const isUndone =
        !into?.added.length ||
        (await FlashcardsApi.setTagOfMany(into.added, into.tag.id, false))
      // if only the second step failed, another try repeats the first without harm
      if (isUndone) last = null
      await load()
    }
    isRestoring = false
  }

  async function merge(into: number) {
    const tag = all.find(({ id }) => id === into)
    const merged = await TagsApi.merge(
      chosen.map(({ id }) => id),
      into,
    )
    if (!merged || !tag) return
    last = { tags: merged.tags, into: { tag, added: merged.added } }
    selected = null
    await load()
  }

  function confirmDelete(chosen: Tag[]) {
    confirmation = {
      title: `Delete ${describe(chosen)}?`,
      description:
        'Your words stay, without the tag. You can undo this until you leave this screen.',
      confirmLabel: 'Delete',
      onConfirm: async () => {
        const deleted = await Promise.all(
          chosen.map(async ({ id, name, color, emoji }) => {
            const flashcardIds = await TagsApi.remove(id)
            return flashcardIds ? [{ name, color, emoji, flashcardIds }] : []
          }),
        )
        const gone = deleted.flat()
        if (gone.length) {
          last = { tags: gone }
          selected = null
        }
        // also if some failed, because the others are gone
        await load()
        return gone.length > 0
      },
    }
  }

  load()
</script>

<section class="page">
  {#if isLoading}<LoadingBar />{/if}
  <!-- of the same height while selecting, so that the list stays in place -->
  <div class="mb-3 flex min-h-11 flex-wrap items-center gap-1.5">
    {#if selected}
      <h1 class="sr-only">Tags</h1>
      <SelectionHeader
        selected={new Set(chosen.map(({ id }) => id))}
        shown={shown.map(({ id }) => id)}
        onSelect={(next) => (selected = next)}
        onStop={() => (selected = null)}
      />
    {:else}
      <h1 class="page-title grow">Tags</h1>
      <button
        type="button"
        class="btn preset-tonal h-11"
        onclick={() => (dialog = { tag: null })}
      >
        <Plus class="size-4" />
        New tag
      </button>
      {#if all.length > 1}
        <button
          type="button"
          class="btn-icon size-11 shrink-0 hover:preset-tonal"
          aria-label="Select several tags"
          title="Select several tags"
          onclick={() => (selected = new Set())}
        >
          <ListChecks class="size-5" />
        </button>
      {/if}
    {/if}
  </div>
  {#if all.length}
    <SearchInput
      class="mb-2"
      placeholder="Search tags by name"
      bind:searchQuery={query}
      onSubmit={() => {}}
    />
  {/if}
  <div role="status">
    {#if last}
      {const { tags: gone, into } = $derived(last)}
      <UndoLine
        text={into
          ? `Merged ${describe(gone)} into “${into.tag.name}”`
          : `Deleted ${describe(gone)}`}
        label={`Undo ${into ? 'merging' : 'deleting'} ${describe(gone)}`}
        isDisabled={isRestoring}
        onUndo={undoDelete}
      />
    {/if}
  </div>
  {#if hasFailed && !allTags.value}
    <Notice
      text="Your tags could not be loaded."
      action="Try again"
      onAction={load}
    />
  {:else if allTags.value && !all.length}
    <Notice
      text="You have no tags yet. Add one here, or on any card in the library."
      action="New tag"
      onAction={() => (dialog = { tag: null })}
    />
  {:else if wanted && !shown.length}
    <Notice
      text={`No tag matches “${wanted}”.`}
      action="Show all tags"
      onAction={() => (query = '')}
    />
  {/if}
  <ul class="grid gap-2">
    {#each shown as tag (tag.id)}
      {const isOn = $derived(!!selected?.has(tag.id))}
      <li
        class={[
          'flex min-h-14 items-center rounded-lg border border-surface-300-700 transition-colors duration-150 motion-reduce:transition-none',
          isOn && 'bg-primary-500/25',
        ]}
      >
        <button
          type="button"
          class="flex min-h-14 min-w-0 grow items-center gap-3 px-3 text-left"
          title={selected ? undefined : 'Show its words in the library'}
          aria-pressed={selected ? isOn : undefined}
          onclick={() =>
            selected
              ? (selected = toggleSelected(selected, tag.id))
              : showWords(tag)}
        >
          {#if selected}<SelectMark {isOn} />{/if}
          <span
            class="size-6 shrink-0 rounded-lg border border-surface-300-700"
            style:background-color={tag.color}
          ></span>
          <span class="min-w-0 grow font-medium wrap-anywhere">
            {tagLabel(tag)}
          </span>
          {#if !selected}
            <ChevronRight class="size-5 shrink-0 opacity-60" />
          {/if}
        </button>
        {#if !selected}
          <button
            type="button"
            class="btn-icon size-11 shrink-0"
            title="Edit tag"
            aria-label={`Edit ${tag.name}`}
            onclick={() => (dialog = { tag })}
          >
            <Pencil class="size-4 opacity-60" />
          </button>
          <button
            type="button"
            class="btn-icon size-11 shrink-0"
            title="Delete tag"
            aria-label={`Delete ${tag.name}`}
            onclick={() => confirmDelete([tag])}
          >
            <Trash2 class="size-4 opacity-60" />
          </button>
        {/if}
      </li>
    {/each}
  </ul>
</section>

{#if selected}
  <!-- the list scrolls with the page, so the buttons stay at its end -->
  <div class="sticky bottom-0 bg-surface-50-950">
    <SelectionBar
      isEmpty={!chosen.length}
      actions={[
        {
          label: 'Merge into one…',
          icon: Merge,
          isDisabled: chosen.length < 2,
          onclick: () => (isMerging = true),
        },
        {
          label: 'Delete…',
          icon: Trash2,
          onclick: () => confirmDelete(chosen),
        },
      ]}
    />
  </div>
{/if}

{#if dialog}
  <TagDialog {...dialog} onClose={() => (dialog = null)} />
{/if}

{#if isMerging}
  <ChoiceSheet
    title={`Which of the ${chosen.length} tags stays? All their words get it.`}
    options={chosen.map((tag) => ({ value: tag.id, label: tagLabel(tag) }))}
    onChoose={merge}
    onClose={() => (isMerging = false)}
  />
{/if}

{#if confirmation}
  <ConfirmDialog {...confirmation} onClose={() => (confirmation = null)} />
{/if}
