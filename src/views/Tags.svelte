<script lang="ts">
  import Card from '@/components/Card.svelte'
  import ColorPickerBlossom from '@/components/ColorPickerBlossom.svelte'
  import { TagsApi } from '@/lib/api/tags'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { Check, Pencil, Plus, Search, Trash2, X } from '@lucide/svelte'
  import { debounce, isEmpty } from 'radashi'
  import { TAGS_COLORS } from './tags'

  let tags = $state<TagDto.Output.Get[]>([])
  let isLoading = $state(false)
  let query = $state('')

  let createName = $state('')
  let createEmoji = $state('')

  let createColor = $state(TAGS_COLORS[0] ?? '#2563eb')
  let isCreating = $state(false)

  let editingTagId = $state<number | null>(null)
  let editName = $state('')
  let editEmoji = $state('')
  let editColor = $state('#000000')
  let isSavingEdit = $state(false)
  let isDeletingFiltered = $state(false)

  async function loadTags(name?: string) {
    isLoading = true
    tags = await TagsApi.list(name)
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

  async function deleteTag(tag: TagDto.Output.Get) {
    const confirmed = confirm(
      `Delete ${tag.name}? This action cannot be undone.`,
    )
    if (!confirmed) return

    const deleted = await TagsApi.remove(tag.id)
    if (!deleted) return
    await loadTags(query.trim() || undefined)
  }

  async function deleteFilteredTags() {
    if (!tags.length || isDeletingFiltered) return

    const confirmed = confirm(
      `Delete ${tags.length} currently shown tag${tags.length === 1 ? '' : 's'}? This action cannot be undone.`,
    )
    if (!confirmed) return

    isDeletingFiltered = true
    const results = await Promise.all(tags.map((tag) => TagsApi.remove(tag.id)))
    isDeletingFiltered = false

    if (results.every(Boolean)) {
      await loadTags(query.trim() || undefined)
    }
  }

  $effect.pre(() => {
    loadTags()
  })

  $effect(() => {
    loadTagsDebounced(query.trim() || undefined)
  })
</script>

<section class="mx-auto w-full max-w-4xl p-4 sm:p-6 lg:p-8">
  <h1 class="mb-3 text-2xl font-semibold tracking-tight">Tags</h1>
  <Card border class="">
    <div class="mt-2 grid gap-4 md:grid-cols-[1fr_auto] p-4">
      <div class="relative">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 opacity-60"
        />
        <input
          class="input pl-9"
          type="search"
          placeholder="Search tags by name"
          bind:value={query}
        />
      </div>
      <button
        class="btn preset-tonal-error max-w-sm place-self-end"
        type="button"
        onclick={deleteFilteredTags}
        disabled={isLoading || !tags.length || isDeletingFiltered}
      >
        <Trash2 class="mr-1 size-4" /> Delete filtered
      </button>
    </div>
    <hr class="hr" />
    <div class=" space-y-2 p-4">
      {#each tags as tag (tag.id)}
        <article
          class="flex rounded-lg border border-surface-300-700 p-2 sm:grid-cols-[1fr_auto] gap-4"
        >
          {#if editingTagId === tag.id}
            <div class="flex place-items-center gap-4 grow">
              <ColorPickerBlossom bind:value={editColor} colors={TAGS_COLORS} />
              <input class="input h-8" bind:value={editName} maxlength="100" />
              <input
                class="input h-8 w-24"
                bind:value={editEmoji}
                placeholder="Emoji"
                maxlength="8"
                aria-label="Edit emoji"
              />
            </div>
            <div class="flex justify-end gap-2">
              <button
                class="btn preset-filled-success"
                type="button"
                onclick={() => saveEdit(tag)}
                disabled={isSavingEdit}
              >
                <Check class="size-4" />
              </button>
              <button
                class="btn preset-tonal"
                type="button"
                onclick={cancelEdit}
              >
                <X class="size-4" />
              </button>
            </div>
          {:else}
            <div class="flex items-center gap-4 grow">
              <span
                class="h-8 w-8 rounded-lg border border-surface-300-700"
                style={`background-color: ${tag.color}`}
              ></span>
              <div>
                <p class="font-medium">
                  {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
                </p>
              </div>
            </div>
            <div class="flex justify-end gap-2">
              <button
                class="btn preset-tonal"
                type="button"
                onclick={() => startEdit(tag)}
                title="Edit tag"
                aria-label="Edit tag"
              >
                <Pencil class="size-4" />
              </button>
              <button
                class="btn preset-tonal-error"
                type="button"
                onclick={() => deleteTag(tag)}
                title="Delete tag"
                aria-label="Delete tag"
              >
                <Trash2 class="size-4" />
              </button>
            </div>
          {/if}
        </article>
      {/each}
    </div>

    <div class={['m-4 p-4 mt-6 rounded-xl border border-surface-300-700']}>
      <h3
        class="mb-3 text-sm font-medium uppercase tracking-[0.12em] opacity-70"
      >
        Add Tag
      </h3>
      <div
        class="flex flex-col gap-8
      "
      >
        <div class="flex gap-2">
          <input
            class="input"
            type="text"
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
            class="input w-24"
            type="text"
            placeholder="Emoji"
            bind:value={createEmoji}
            maxlength="8"
            aria-label="Emoji"
          />

          <ColorPickerBlossom bind:value={createColor} colors={TAGS_COLORS} />
        </div>
        <button
          class="btn preset-filled-primary-50-950"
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
