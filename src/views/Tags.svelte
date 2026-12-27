<script lang="ts">
  import ActionButton from '@/components/ActionButton.svelte'
  import Card from '@/components/Card.svelte'
  import ChoiceSheet from '@/components/ChoiceSheet.svelte'
  import ConfirmDialog, {
    type Confirmation,
  } from '@/components/ConfirmDialog.svelte'
  import FilterChip from '@/components/FilterChip.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import SelectionBar from '@/components/SelectionBar.svelte'
  import SelectionHeader from '@/components/SelectionHeader.svelte'
  import SelectMark from '@/components/SelectMark.svelte'
  import ColorPickerBlossom from '@/components/ColorPickerBlossom.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import Check from '@lucide/svelte/icons/check'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import ListChecks from '@lucide/svelte/icons/list-checks'
  import Merge from '@lucide/svelte/icons/merge'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Plus from '@lucide/svelte/icons/plus'
  import Search from '@lucide/svelte/icons/search'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import Undo2 from '@lucide/svelte/icons/undo-2'
  import X from '@lucide/svelte/icons/x'
  import { takeFocus } from '@/lib/focus'
  import { createLatest } from '@/lib/search/search-state'
  import { toggleSelected, type Selected } from '@/lib/selection'
  import { toaster } from '@/components/Toaster.svelte'
  import { debounce, isEmpty } from 'radashi'
  import { TAGS_COLORS } from '@/lib/tags/colors'
  import { showOnly } from '@/stores/library'
  import { push } from 'svelte-spa-router'

  let tags = $state<TagDto.Output.Get[]>([])
  let isLoading = $state(false)
  let hasLoaded = $state(false)
  let hasFailed = $state(false)
  let query = $state('')
  /** What the tags shown were searched for. */
  let shownQuery = $state('')

  let createName = $state('')
  let createEmoji = $state('')

  let createColor = $state(TAGS_COLORS[0] ?? '#2563eb')
  let isCreating = $state(false)

  let editingTagId = $state<number | null>(null)
  let editName = $state('')
  let editEmoji = $state('')
  let editColor = $state('#000000')
  let isSavingEdit = $state(false)
  let confirmation = $state.raw<Confirmation | null>(null)
  interface Change {
    /** Deleted, with the words that had them. */
    tags: TagDto.Input.Assign['tags']
    /** For a merge: the tag that stayed, and the words that got it. */
    into?: { tag: TagDto.Output.Get; added: number[] }
  }
  /** The last deletion or merge, until it is undone. */
  let last = $state.raw<Change | null>(null)
  /** Null unless tags are being selected. */
  let selected = $state.raw<Selected | null>(null)
  let isMerging = $state<boolean>(false)
  /** Those that are gone since do not count. */
  const chosen = $derived(tags.filter(({ id }) => selected?.has(id)))
  let isRestoring = $state<boolean>(false)

  const latestLoad = createLatest()

  async function loadTags(name?: string) {
    const isCurrent = latestLoad.start()
    isLoading = true
    const loaded = await TagsApi.load(name)
    if (!isCurrent()) return
    hasFailed = !loaded
    // after a failure the tags before stay, instead of looking deleted
    if (loaded) {
      tags = loaded
      shownQuery = name ?? ''
      hasLoaded = true
    }
    isLoading = false
  }

  const loadTagsDebounced = debounce({ delay: 250 }, (name?: string) =>
    loadTags(name),
  )

  async function createTag() {
    if (isEmpty(createName.trim())) return

    isCreating = true
    const payload: TagDto.Input.Post = {
      name: createName.trim(),
      color: createColor,
      emoji: createEmoji.trim() || undefined,
    }

    const created = await TagsApi.create(payload)
    isCreating = false

    if (!created) return
    if (tags.some((tag) => tag.id === created.id)) {
      toaster.info({
        title: 'Tag exists',
        description: `“${created.name}” is already in the list. You can edit it there.`,
      })
    }
    createName = ''
    createEmoji = ''
    createColor = '#2563eb'
    await loadTags(query.trim() || undefined)
  }

  function showWords(tag: TagDto.Output.Get) {
    showOnly({ tagIds: [tag.id] })
    push('/library')
  }

  function startEdit(tag: TagDto.Output.Get) {
    editingTagId = tag.id
    editName = tag.name
    editEmoji = tag.emoji ?? ''
    editColor = tag.color
  }

  function cancelEdit() {
    editingTagId = null
    editName = ''
    editEmoji = ''
    editColor = '#000000'
  }

  async function saveEdit(tag: TagDto.Output.Get) {
    if (editingTagId !== tag.id || isEmpty(editName.trim())) return

    isSavingEdit = true
    const payload: TagDto.Input.Put = {
      name: editName.trim(),
      color: editColor,
      emoji: editEmoji.trim() || null,
    }
    const updated = await TagsApi.update(tag.id, payload)
    isSavingEdit = false

    if (!updated) return
    cancelEdit()
    await loadTags(query.trim() || undefined)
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
      await loadTags(query.trim() || undefined)
    }
    isRestoring = false
  }

  async function merge(into: number) {
    const tag = tags.find(({ id }) => id === into)
    const merged = await TagsApi.merge(
      chosen.map(({ id }) => id),
      into,
    )
    if (!merged || !tag) return
    last = { tags: merged.tags, into: { tag, added: merged.added } }
    selected = null
    await loadTags(query.trim() || undefined)
  }

  function confirmDelete(chosen: TagDto.Output.Get[]) {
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
        await loadTags(query.trim() || undefined)
        return gone.length > 0
      },
    }
  }

  loadTags()
</script>

<section class="relative mx-auto w-full max-w-4xl p-4 sm:p-6 lg:p-8">
  {#if isLoading}
    <LoadingBar />
  {/if}
  <h1 class="mb-3 text-2xl font-semibold tracking-tight">Tags</h1>
  <Card border class="">
    <div class="mt-2 grid gap-2 p-4">
      <div class="relative">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 opacity-60"
        />
        <input
          class="input h-11 pl-9 text-base"
          type="search"
          aria-label="Search tags by name"
          placeholder="Search tags by name"
          bind:value={query}
          oninput={({ currentTarget }) =>
            loadTagsDebounced(currentTarget.value.trim() || undefined)}
        />
      </div>
      {#if selected}
        <div class="flex flex-wrap gap-1.5">
          <SelectionHeader
            selected={new Set(chosen.map(({ id }) => id))}
            shown={tags.map(({ id }) => id)}
            onSelect={(next) => (selected = next)}
            onStop={() => (selected = null)}
          />
        </div>
      {:else if tags.length > 1}
        <div class="flex">
          <ActionButton
            label="Select several tags"
            onclick={() => {
              cancelEdit()
              selected = new Set()
            }}
          >
            <ListChecks class="size-4" />
            Select
          </ActionButton>
        </div>
      {/if}
    </div>
    <hr class="hr" />
    <div class=" space-y-2 p-4">
      <div role="status">
        {#if last}
          {const { tags: gone, into } = $derived(last)}
          <div class="animate-rise-in flex items-center gap-2 text-sm">
            <span class="min-w-0 truncate opacity-70">
              {#if into}
                Merged {describe(gone)} into “{into.tag.name}”
              {:else}
                Deleted {describe(gone)}
              {/if}
            </span>
            <FilterChip
              label={`Undo ${into ? 'merging' : 'deleting'} ${describe(gone)}`}
              onclick={undoDelete}
            >
              <Undo2 class="size-4" />
              Undo
            </FilterChip>
          </div>
        {/if}
      </div>
      {#if hasFailed}
        <Notice
          text="Your tags could not be loaded."
          action="Try again"
          onAction={() => loadTags(query.trim() || undefined)}
        />
      {:else if hasLoaded && !tags.length && shownQuery}
        <Notice
          text={`No tag matches “${shownQuery}”.`}
          action="Show all tags"
          onAction={() => {
            query = ''
            loadTags()
          }}
        />
      {:else if hasLoaded && !tags.length}
        <Notice
          text="You have no tags yet. Add one below, or on any card in the library."
        />
      {/if}
      {#each tags as tag (tag.id)}
        {#if selected}
          {const isOn = $derived(selected.has(tag.id))}
          <button
            type="button"
            class={[
              'flex min-h-14 w-full items-center gap-3 rounded-lg border border-surface-300-700 px-2 text-left transition-colors duration-150 motion-reduce:transition-none',
              isOn && 'bg-primary-500/25',
            ]}
            aria-pressed={isOn}
            onclick={() =>
              (selected = selected && toggleSelected(selected, tag.id))}
          >
            <SelectMark {isOn} />
            <span
              class="size-5 shrink-0 rounded"
              style:background-color={tag.color}
            ></span>
            <span class="min-w-0 wrap-anywhere">
              {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
            </span>
          </button>
        {:else}
          <article
            class="flex rounded-lg border border-surface-300-700 p-2 gap-4"
          >
            {#if editingTagId === tag.id}
              <form
                class="flex grow flex-wrap items-center gap-2 outline-none"
                tabindex="-1"
                aria-label={`Edit ${tag.name}`}
                {@attach takeFocus}
                onsubmit={(event) => {
                  event.preventDefault()
                  saveEdit(tag)
                }}
              >
                <input
                  class="input h-11 basis-full sm:min-w-0 sm:flex-1 sm:basis-0"
                  bind:value={editName}
                  maxlength="100"
                  aria-label="Edit name"
                  enterkeyhint="done"
                />
                <ColorPickerBlossom
                  bind:value={editColor}
                  colors={TAGS_COLORS}
                  coreSize={44}
                />
                <input
                  class="input h-11 w-24"
                  bind:value={editEmoji}
                  placeholder="Emoji"
                  maxlength="8"
                  aria-label="Edit emoji"
                  enterkeyhint="done"
                />
                <button
                  class="btn preset-filled-success ml-auto size-11 p-0"
                  type="submit"
                  disabled={isSavingEdit}
                  aria-label="Save tag"
                >
                  <Check class="size-4" />
                </button>
                <button
                  class="btn preset-tonal size-11 p-0"
                  type="button"
                  onclick={cancelEdit}
                  aria-label="Cancel"
                >
                  <X class="size-4" />
                </button>
              </form>
            {:else}
              <button
                type="button"
                class="flex min-h-11 min-w-0 grow items-center gap-4 text-left"
                title="Show its words in the library"
                onclick={() => showWords(tag)}
              >
                <span
                  class="h-8 w-8 shrink-0 rounded-lg border border-surface-300-700"
                  style={`background-color: ${tag.color}`}
                ></span>
                <span class="min-w-0 grow font-medium wrap-anywhere">
                  {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
                </span>
                <ChevronRight class="size-5 shrink-0 opacity-60" />
              </button>
              <div class="flex justify-end gap-2">
                <button
                  class="btn preset-tonal size-11 p-0"
                  type="button"
                  onclick={() => startEdit(tag)}
                  title="Edit tag"
                  aria-label={`Edit ${tag.name}`}
                >
                  <Pencil class="size-4" />
                </button>
                <button
                  class="btn size-11 p-0 opacity-60 hover:opacity-100"
                  type="button"
                  onclick={() => confirmDelete([tag])}
                  title="Delete tag"
                  aria-label={`Delete ${tag.name}`}
                >
                  <Trash2 class="size-4" />
                </button>
              </div>
            {/if}
          </article>
        {/if}
      {/each}
    </div>

    {#if !selected}
      <div class={['m-4 p-4 mt-6 rounded-xl border border-surface-300-700']}>
        <h2 class="heading mb-3">Add Tag</h2>
        <div
          class="flex flex-col gap-8
      "
        >
          <div class="flex gap-2">
            <input
              class="input h-11 min-w-0 text-base"
              type="text"
              aria-label="Tag name"
              placeholder="Tag name"
              maxlength="100"
              bind:value={createName}
              onkeypress={(event) => {
                if (event.key === 'Enter') {
                  createTag()
                }
              }}
            />
            <input
              class="input h-11 w-24 text-base"
              type="text"
              placeholder="Emoji"
              bind:value={createEmoji}
              maxlength="8"
              aria-label="Emoji"
            />

            <ColorPickerBlossom
              bind:value={createColor}
              colors={TAGS_COLORS}
              coreSize={44}
            />
          </div>
          <button
            class="btn preset-filled-primary-50-950 h-11"
            type="button"
            onclick={createTag}
            disabled={isCreating}
          >
            <Plus class="mr-1 size-4" /> Add
          </button>
        </div>
      </div>
    {/if}
  </Card>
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

{#if isMerging}
  <ChoiceSheet
    title={`Which of the ${chosen.length} tags stays? All their words get it.`}
    options={chosen.map(({ id, name, emoji }) => ({
      value: id,
      label: emoji ? `${emoji} ${name}` : name,
    }))}
    onChoose={merge}
    onClose={() => (isMerging = false)}
  />
{/if}

{#if confirmation}
  <ConfirmDialog {...confirmation} onClose={() => (confirmation = null)} />
{/if}
