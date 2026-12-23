<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { Check, Pencil, Search, Trash2 } from '@lucide/svelte'
  import { Popover, Portal } from '@skeletonlabs/skeleton-svelte'
  import ColorPickerBlossom from './ColorPickerBlossom.svelte'
  import { TagsApi } from '@/lib/api/tags'
  import { countVisibleTags } from '@/lib/tags/visible-tags'

  type Tag = Pick<TagDto.Output.Get, 'id' | 'name' | 'color' | 'emoji'>
  export type TagCreateInput = Pick<Tag, 'name' | 'color' | 'emoji'>

  interface Props extends CustomElement {
    tags?: Tag[]
    editable?: boolean

    onAssignTags?: (tags: Tag[]) => void | Promise<void>
    onRemoveTags?: (tags: Tag[]) => void | Promise<void>
    onCreateTags?: (tags: TagCreateInput[]) => Promise<Tag[] | null>
  }

  let {
    tags = [],
    editable = false,

    onAssignTags,
    onRemoveTags,
    onCreateTags,
    class: className,
    ...rest
  }: Props = $props()

  let containerElement = $state<HTMLDivElement>()
  let overflowMeasureElement = $state<HTMLSpanElement>()
  let chipElements = $state<Array<HTMLSpanElement | undefined>>([])
  let visibleTagCount = $state(Infinity)
  let locallyAssignedTags = $state<Tag[]>([])
  let removedTagIds = $state<number[]>([])
  let searchQuery = $state('')
  let searchResults = $state<Tag[]>([])
  let createColor = $state('#2563eb')
  let createEmoji = $state('')
  let isSearching = $state(false)
  let isSaving = $state(false)
  let isPickerOpen = $state(false)

  const displayedTags = $derived([
    ...tags.filter((tag) => !removedTagIds.includes(tag.id)),
    ...locallyAssignedTags.filter(
      (localTag) =>
        !removedTagIds.includes(localTag.id) &&
        !tags.some((tag) => tag.id === localTag.id),
    ),
  ])
  const trimmedSearchQuery = $derived(searchQuery.trim())
  const assignableSearchResults = $derived(
    searchResults.filter(
      (tag) => !displayedTags.some((assignedTag) => assignedTag.id === tag.id),
    ),
  )
  const exactMatch = $derived(
    [...displayedTags, ...searchResults].find(
      (tag) =>
        tag.name.toLocaleLowerCase() === trimmedSearchQuery.toLocaleLowerCase(),
    ),
  )
  const hiddenTagCount = $derived(
    Math.max(0, displayedTags.length - visibleTagCount),
  )

  async function searchTags(query: string) {
    const results = await TagsApi.list(query)
    if (trimmedSearchQuery !== query) return
    searchResults = results
    isSearching = false
  }

  async function assignTag(tag: Tag) {
    if (
      isSaving ||
      displayedTags.some((assignedTag) => assignedTag.id === tag.id)
    )
      return

    isSaving = true
    try {
      await onAssignTags?.([tag])
      locallyAssignedTags = [...locallyAssignedTags, tag]
      removedTagIds = removedTagIds.filter((id) => id !== tag.id)
      searchQuery = ''
    } finally {
      isSaving = false
    }
  }

  async function removeTag(tag: Tag) {
    if (isSaving) return

    isSaving = true
    try {
      await onRemoveTags?.([tag])
      removedTagIds = [...removedTagIds, tag.id]
      locallyAssignedTags = locallyAssignedTags.filter(
        (assignedTag) => assignedTag.id !== tag.id,
      )
    } finally {
      isSaving = false
    }
  }

  async function createTag() {
    if (
      !trimmedSearchQuery ||
      exactMatch ||
      isSearching ||
      !onCreateTags ||
      isSaving
    )
      return

    isSaving = true
    try {
      const createdTags = await onCreateTags([
        {
          name: trimmedSearchQuery,
          color: createColor,
          emoji: createEmoji.trim() || '',
        },
      ])
      if (!createdTags?.length) return
      locallyAssignedTags = [...locallyAssignedTags, ...createdTags]
      searchQuery = ''
      createColor = '#2563eb'
      createEmoji = ''
    } finally {
      isSaving = false
    }
  }

  function scheduleSearch(query: string) {
    if (!editable || !isPickerOpen) return

    isSearching = true
    // wait for a pause in typing, but show all tags at once
    const timer = setTimeout(() => void searchTags(query), query ? 250 : 0)
    return () => clearTimeout(timer)
  }

  $effect(() => scheduleSearch(trimmedSearchQuery))

  function recalculateVisibleTags() {
    if (!containerElement || !overflowMeasureElement) return

    visibleTagCount = countVisibleTags({
      chipWidths: displayedTags.map(
        (_, index) => chipElements[index]?.offsetWidth ?? 0,
      ),
      availableWidth: containerElement.clientWidth,
      overflowWidth: overflowMeasureElement.offsetWidth,
      controlWidth: editable ? 32 : 0,
      gap: 6,
    })
  }

  $effect(() => {
    tags
    displayedTags
    visibleTagCount = displayedTags.length

    const frame = requestAnimationFrame(recalculateVisibleTags)
    const resizeObserver = new ResizeObserver(recalculateVisibleTags)
    if (containerElement) resizeObserver.observe(containerElement)

    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
    }
  })
</script>

{#snippet tagChip(tag: Tag, className = '', hidden = false)}
  <span
    class={[
      'chip preset-tonal shrink-0 max-w-full gap-1.5 ring-1 ring-inset p-1',
      className,
      hidden && 'invisible absolute',
    ]}
    style={`--tw-ring-color: ${tag.color ?? '#64748b'}`}
    aria-hidden={hidden}
  >
    <span class="truncate leading-5 pr-1">
      {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
    </span>
  </span>
{/snippet}

<div
  bind:this={containerElement}
  class={['w-full min-w-0', className]}
  data-mode={editable ? 'editable' : 'display'}
  {...rest}
>
  <div
    class="flex min-w-0 items-center gap-1 overflow-hidden"
    aria-label="Tags"
  >
    {#each displayedTags as tag, index (tag.id)}
      <span
        bind:this={chipElements[index]}
        class={[index >= visibleTagCount && 'invisible absolute']}
        aria-hidden={index >= visibleTagCount}
      >
        {@render tagChip(tag)}
      </span>
    {/each}

    {#if hiddenTagCount > 0}
      <Popover>
        <Popover.Trigger
          class="chip preset-tonal shrink-0 max-w-full cursor-pointer border-0"
          aria-label={`Show ${hiddenTagCount} more tags`}
        >
          +{hiddenTagCount}
        </Popover.Trigger>
        <Popover.Context>
          {#snippet children(api)}
            {#if api().open}
              <Portal>
                <Popover.Positioner>
                  <Popover.Content
                    class="z-50 max-h-64 w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-md border border-surface-300-700 bg-surface-50-950 p-2 shadow-lg"
                  >
                    <div class="flex flex-wrap gap-1.5">
                      {#each displayedTags as tag (tag.id)}
                        {@render tagChip(tag)}
                      {/each}
                    </div>
                  </Popover.Content>
                </Popover.Positioner>
              </Portal>
            {/if}
          {/snippet}
        </Popover.Context>
      </Popover>
    {/if}
    {#if editable}
      <Popover
        open={isPickerOpen}
        onOpenChange={({ open }) => (isPickerOpen = open)}
      >
        <Popover.Trigger
          class="btn-icon size-7 p-0 preset-tonal shrink-0 "
          aria-label="Edit tags"
          title="Edit tags"
        >
          <Pencil class="size-4" />
        </Popover.Trigger>
        <Popover.Context>
          {#snippet children(api)}
            {#if api().open}
              <Portal>
                <Popover.Positioner>
                  <Popover.Content
                    class="z-50 w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg"
                  >
                    <form
                      class="grid gap-2"
                      onsubmit={(event) => {
                        event.preventDefault()
                        void createTag()
                      }}
                    >
                      {#if displayedTags.length}
                        <div class="max-h-36 overflow-y-auto">
                          <p class="px-2 py-1 text-xs font-medium opacity-60">
                            Assigned tags
                          </p>
                          {#each displayedTags as tag (tag.id)}
                            <div class="flex items-center gap-2 px-2 py-1.5">
                              <span
                                class="size-3 mt-1 shrink-0 rounded-full"
                                style={`background-color: ${tag.color ?? '#64748b'}`}
                                aria-hidden="true"
                              ></span>
                              <span class="min-w-0 flex-1 truncate">
                                {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
                              </span>
                              <button
                                class="btn-icon preset-tonal-error size-7 shrink-0"
                                type="button"
                                onclick={() => void removeTag(tag)}
                                disabled={isSaving}
                                aria-label={`Remove ${tag.name}`}
                                title={`Remove ${tag.name}`}
                              >
                                <Trash2 class="size-3.5" />
                              </button>
                            </div>
                          {/each}
                        </div>
                        <hr class="hr py-1" />
                      {/if}
                      <div class="flex min-w-0 items-center gap-2">
                        <Search class="size-4 shrink-0 opacity-60" />
                        <input
                          class="input h-8 min-w-0 flex-1"
                          bind:value={searchQuery}
                          placeholder="Search or create a tag"
                          aria-label="Search tags"
                        />
                      </div>
                      <div>
                        {#if !trimmedSearchQuery}
                          <p class="px-2 py-1 text-xs font-medium opacity-60">
                            All tags
                          </p>
                        {/if}
                        {#if isSearching}
                          <p class="px-2 py-1.5 text-sm opacity-60">
                            {trimmedSearchQuery
                              ? 'Searching tags...'
                              : 'Loading tags...'}
                          </p>
                        {:else if !assignableSearchResults.length}
                          <p class="px-2 py-1.5 text-sm opacity-60">
                            {trimmedSearchQuery
                              ? 'No tags found'
                              : 'No tags available'}
                          </p>
                        {:else}
                          <div class="max-h-40 overflow-y-auto">
                            {#each assignableSearchResults as tag (tag.id)}
                              <button
                                class="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:preset-tonal"
                                type="button"
                                onclick={() => void assignTag(tag)}
                                disabled={isSaving}
                              >
                                <span
                                  class="size-3 shrink-0 rounded-full border border-surface-300-700"
                                  style={`background-color: ${tag.color ?? '#64748b'}`}
                                ></span>
                                <span class="truncate">
                                  {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
                                </span>
                              </button>
                            {/each}
                          </div>
                        {/if}
                        {#if trimmedSearchQuery && !exactMatch}
                          <div
                            class="mt-2 grid gap-2 border-t border-surface-300-700 pt-2"
                          >
                            <div class="flex items-center gap-2">
                              <ColorPickerBlossom
                                bind:value={createColor}
                                class=""
                                coreSize={32}
                              />
                              <input
                                class="input h-8 w-20"
                                bind:value={createEmoji}
                                placeholder="Emoji"
                                maxlength="8"
                                aria-label="Emoji"
                              />
                              <button
                                class="btn preset-outlined-success-500 min-w-0 flex-1"
                                type="submit"
                                disabled={isSearching ||
                                  isSaving ||
                                  !onCreateTags}
                              >
                                <Check class="size-4" /> Create “{trimmedSearchQuery}”
                              </button>
                            </div>
                          </div>
                        {/if}
                      </div>
                    </form>
                  </Popover.Content>
                </Popover.Positioner>
              </Portal>
            {/if}
          {/snippet}
        </Popover.Context>
      </Popover>
    {/if}
  </div>

  <span
    bind:this={overflowMeasureElement}
    class="chip preset-tonal invisible absolute whitespace-nowrap"
    aria-hidden="true"
  >
    +{displayedTags.length}
  </span>
</div>
