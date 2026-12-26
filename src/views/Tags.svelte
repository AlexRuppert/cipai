<script lang="ts">
  import Card from '@/components/Card.svelte'
  import ConfirmDialog, {
    type Confirmation,
  } from '@/components/ConfirmDialog.svelte'
  import FilterChip from '@/components/FilterChip.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import ColorPickerBlossom from '@/components/ColorPickerBlossom.svelte'
  import { TagsApi } from '@/lib/api/tags'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { Check, Pencil, Plus, Search, Trash2, Undo2, X } from '@lucide/svelte'
  import { takeFocus } from '@/lib/focus'
  import { createLatest } from '@/lib/search/search-state'
  import { toaster } from '@/components/Toaster.svelte'
  import { debounce, isEmpty } from 'radashi'
  import { TAGS_COLORS } from '@/lib/tags/colors'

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
  /** The tags of the last deletion, until they are restored. */
  let lastDeleted = $state.raw<TagDto.Input.Assign['tags']>([])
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
    if (isRestoring) return
    isRestoring = true
    if (await TagsApi.assignToCards(lastDeleted)) {
      lastDeleted = []
      await loadTags(query.trim() || undefined)
    }
    isRestoring = false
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
        if (gone.length) lastDeleted = gone
        // also if some failed, because the others are gone
        await loadTags(query.trim() || undefined)
        return gone.length > 0
      },
    }
  }

  $effect.pre(() => {
    loadTags()
  })

  $effect(() => {
    loadTagsDebounced(query.trim() || undefined)
  })
</script>

<section class="relative mx-auto w-full max-w-4xl p-4 sm:p-6 lg:p-8">
  {#if isLoading}
    <LoadingBar />
  {/if}
  <h1 class="mb-3 text-2xl font-semibold tracking-tight">Tags</h1>
  <Card border class="">
    <div class="mt-2 grid gap-4 md:grid-cols-[1fr_auto] p-4">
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
        />
      </div>
      <!-- only for tags that were searched for, never all of them by mistake -->
      {#if shownQuery && shownQuery === query.trim() && tags.length > 1}
        <button
          class="btn preset-tonal-error animate-rise-in h-11 max-w-sm place-self-end"
          type="button"
          onclick={() => confirmDelete(tags)}
          disabled={isLoading}
        >
          <Trash2 class="mr-1 size-4" /> Delete these {tags.length}
        </button>
      {/if}
    </div>
    <hr class="hr" />
    <div class=" space-y-2 p-4">
      <div role="status">
        {#if lastDeleted.length}
          <div class="animate-rise-in flex items-center gap-2 text-sm">
            <span class="min-w-0 truncate opacity-70">
              Deleted {describe(lastDeleted)}
            </span>
            <FilterChip
              label={`Undo deleting ${describe(lastDeleted)}`}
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
          onAction={() => (query = '')}
        />
      {:else if hasLoaded && !tags.length}
        <Notice
          text="You have no tags yet. Add one below, or on any card in the library."
        />
      {/if}
      {#each tags as tag (tag.id)}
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
            <div class="flex min-w-0 items-center gap-4 grow">
              <span
                class="h-8 w-8 shrink-0 rounded-lg border border-surface-300-700"
                style={`background-color: ${tag.color}`}
              ></span>
              <div class="min-w-0">
                <p class="font-medium wrap-anywhere">
                  {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
                </p>
              </div>
            </div>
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
      {/each}
    </div>

    <div class={['m-4 p-4 mt-6 rounded-xl border border-surface-300-700']}>
      <h2
        class="mb-3 text-sm font-medium uppercase tracking-[0.12em] opacity-70"
      >
        Add Tag
      </h2>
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
  </Card>
</section>

{#if confirmation}
  <ConfirmDialog {...confirmation} onClose={() => (confirmation = null)} />
{/if}
