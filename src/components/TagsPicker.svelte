<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import Check from '@lucide/svelte/icons/check'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Search from '@lucide/svelte/icons/search'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import Undo2 from '@lucide/svelte/icons/undo-2'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import FilterChip from './FilterChip.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import TagSuggestions from './TagSuggestions.svelte'
  import { TagsApi } from '@/lib/api/tags'
  import { findTags } from '@/lib/tags/arrange-tags'
  import type { KnownTag } from '@/lib/tags/tagging'
  import type { TaggedPhrase } from '@/stores/tag-suggestions'
  import { countVisibleTags } from '@/lib/tags/visible-tags'

  type Tag = Pick<TagDto.Output.Get, 'id' | 'name' | 'color' | 'emoji'>
  export type TagCreateInput = Pick<Tag, 'name' | 'color' | 'emoji'>

  interface Props extends CustomElement {
    tags?: Tag[]
    editable?: boolean
    /** Shows the search and selection directly, without a button to open them. */
    inline?: boolean
    /**
     * For filters: offers only these tags and creates none. The parent shows the ones
     * that are chosen.
     */
    options?: (Tag & { count?: number })[]
    /** For a parent that shows the assigned tags itself. */
    areAssignedHidden?: boolean
    /** Shows the words with a tag. Without it, a tap on a tag does nothing. */
    onOpen?: (tag: Tag) => void
    /** Offers tags that AI suggests for this word. */
    suggestFor?: TaggedPhrase

    // Each changes `tags` and says whether that worked.
    onAssignTags?: (tags: Tag[]) => boolean | Promise<boolean>
    onRemoveTags?: (tags: Tag[]) => boolean | Promise<boolean>
    onCreateTags?: (tags: TagCreateInput[]) => Promise<boolean>
  }

  let {
    tags = [],
    editable = false,
    inline = false,
    options,
    areAssignedHidden = false,
    suggestFor,
    onOpen,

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
  let searchQuery = $state('')
  let searchResults = $state<Tag[]>([])
  let createColor = $state('#2563eb')
  let createEmoji = $state('')
  let isSearching = $state(false)
  let isSaving = $state(false)
  let isPickerOpen = $state(false)
  let lastRemoved = $state.raw<Tag | null>(null)

  const trimmedSearchQuery = $derived(searchQuery.trim())
  const offeredTags = $derived<(Tag & { count?: number })[]>(
    options ? findTags(options, trimmedSearchQuery) : searchResults,
  )
  const assignableSearchResults = $derived(
    offeredTags.filter(
      (tag) => !tags.some((assignedTag) => assignedTag.id === tag.id),
    ),
  )
  const exactMatch = $derived(
    [...tags, ...offeredTags].find(
      (tag) =>
        tag.name.toLocaleLowerCase() === trimmedSearchQuery.toLocaleLowerCase(),
    ),
  )
  /** Not if the tag was added again in another way. */
  const undoable = $derived(
    tags.some(({ id }) => id === lastRemoved?.id) ? null : lastRemoved,
  )
  const hiddenTagCount = $derived(Math.max(0, tags.length - visibleTagCount))

  /** False if it failed or something else was typed meanwhile. */
  async function searchTags(query: string): Promise<boolean> {
    const results = await TagsApi.load(query)
    if (trimmedSearchQuery !== query) return false
    searchResults = results ?? []
    isSearching = false
    return results !== null
  }

  /** Enter takes the tag with this name, or creates it; a filter takes the first match. */
  async function submitTag() {
    if (!trimmedSearchQuery || isSaving) return
    if (isSearching && !(await searchTags(trimmedSearchQuery))) return
    const match = exactMatch ?? (options && assignableSearchResults[0])
    if (match) await assignTag(match)
    else await createTag()
  }

  async function assignTag(tag: Tag) {
    if (isSaving) return
    if (tags.some((assignedTag) => assignedTag.id === tag.id)) {
      searchQuery = ''
      return
    }

    isSaving = true
    try {
      if (await onAssignTags?.([tag])) searchQuery = ''
    } finally {
      isSaving = false
    }
  }

  async function removeTag(tag: Tag) {
    if (isSaving) return

    isSaving = true
    try {
      if (await onRemoveTags?.([tag])) lastRemoved = tag
    } finally {
      isSaving = false
    }
  }

  async function undoRemove(tag: Tag) {
    if (isSaving) return

    isSaving = true
    try {
      if (await onAssignTags?.([tag])) lastRemoved = null
    } finally {
      isSaving = false
    }
  }

  async function create(input: TagCreateInput): Promise<boolean> {
    if (!onCreateTags || isSaving) return false

    isSaving = true
    try {
      return await onCreateTags([input])
    } finally {
      isSaving = false
    }
  }

  async function createTag() {
    const isCreated = await create({
      name: trimmedSearchQuery,
      color: createColor,
      emoji: createEmoji.trim() || '',
    })
    if (!isCreated) return
    searchQuery = ''
    createColor = '#2563eb'
    createEmoji = ''
  }

  const takeSuggestion = ({ id, ...look }: KnownTag) =>
    id === undefined ? create(look) : assignTag({ id, ...look })

  function scheduleSearch(query: string) {
    if (options || !editable || !(inline || isPickerOpen)) return

    isSearching = true
    // wait for a pause in typing, but show all tags at once
    const timer = setTimeout(() => void searchTags(query), query ? 250 : 0)
    return () => clearTimeout(timer)
  }

  $effect(() => scheduleSearch(trimmedSearchQuery))

  function recalculateVisibleTags() {
    if (!containerElement || !overflowMeasureElement) return

    visibleTagCount = countVisibleTags({
      chipWidths: tags.map((_, index) => chipElements[index]?.offsetWidth ?? 0),
      availableWidth: containerElement.clientWidth,
      overflowWidth: overflowMeasureElement.offsetWidth,
      controlWidth: editable ? 44 : 0,
      gap: 6,
    })
  }

  $effect(() => {
    tags
    visibleTagCount = tags.length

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
  <!-- the whole height of the row can be tapped -->
  <svelte:element
    this={onOpen ? 'button' : 'span'}
    type={onOpen && 'button'}
    title={onOpen && `Show the words with “${tag.name}”`}
    onclick={onOpen && (() => onOpen(tag))}
    class={[
      'chip preset-tonal shrink-0 max-w-full gap-1.5 ring-1 ring-inset p-1',
      onOpen && 'relative after:absolute after:inset-x-0 after:-inset-y-2',
      className,
      hidden && 'invisible absolute',
    ]}
    style={`--tw-ring-color: ${tag.color ?? '#64748b'}`}
    aria-hidden={hidden}
  >
    <span class="truncate leading-5 pr-1">
      {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
    </span>
  </svelte:element>
{/snippet}

{#snippet pickerForm()}
  <form
    class="grid gap-2"
    onsubmit={(event) => {
      event.preventDefault()
      void submitTag()
    }}
  >
    {#if (tags.length || undoable) && !options && !areAssignedHidden}
      <div class="max-h-36 overflow-y-auto">
        <p class="px-2 py-1 text-xs font-medium opacity-60">Assigned tags</p>
        {#each tags as tag (tag.id)}
          <div class="flex items-center gap-2 pl-2">
            <span
              class="size-3 shrink-0 rounded-full"
              style={`background-color: ${tag.color ?? '#64748b'}`}
              aria-hidden="true"
            ></span>
            <span class="min-w-0 flex-1 truncate">
              {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
            </span>
            <button
              class="btn-icon size-11 shrink-0 opacity-60 hover:opacity-100"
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
      <div role="status">
        {#if undoable}
          {const tag = $derived(undoable)}
          <div class="animate-rise-in flex items-center gap-2 pl-2 text-sm">
            <span class="min-w-0 flex-1 truncate opacity-60">
              Removed “{tag.name}”
            </span>
            <FilterChip
              label={`Undo removing ${tag.name}`}
              onclick={() => void undoRemove(tag)}
            >
              <Undo2 class="size-4" />
              Undo
            </FilterChip>
          </div>
        {/if}
      </div>
      <hr class="hr py-1" />
    {/if}
    <div class="flex min-w-0 items-center gap-2">
      <Search class="size-4 shrink-0 opacity-60" />
      <input
        class="input h-11 min-w-0 flex-1"
        bind:value={searchQuery}
        placeholder={options ? 'Search tags' : 'Search or create a tag'}
        maxlength="100"
        aria-label="Search tags"
        autocomplete="off"
        enterkeyhint="done"
      />
    </div>
    <!-- a fixed height keeps what is below in place while tags load -->
    <div class={[inline && 'h-48 overflow-y-auto']}>
      {#if !trimmedSearchQuery && !options}
        {#if suggestFor}
          <TagSuggestions
            phrase={suggestFor}
            {tags}
            isDisabled={isSaving}
            onTake={takeSuggestion}
          />
        {:else}
          <p class="px-2 py-1 text-xs font-medium opacity-60">All tags</p>
        {/if}
      {/if}
      {#if isSearching}
        <p class="px-2 py-1.5 text-sm opacity-60">
          {trimmedSearchQuery ? 'Searching tags...' : 'Loading tags...'}
        </p>
      {:else if !assignableSearchResults.length}
        <p class="px-2 py-1.5 text-sm opacity-60">
          {trimmedSearchQuery ? 'No tags found' : 'No tags available'}
        </p>
      {:else}
        <div class={[!inline && 'max-h-40 overflow-y-auto']}>
          {#each assignableSearchResults as tag (tag.id)}
            <button
              class="flex min-h-11 w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:preset-tonal"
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
              {#if tag.count !== undefined}
                <span class="ml-auto text-sm tabular-nums opacity-60">
                  {tag.count}
                </span>
              {/if}
            </button>
          {/each}
        </div>
      {/if}
      {#if trimmedSearchQuery && !exactMatch && !options}
        <div class="mt-2 grid gap-2 border-t border-surface-300-700 pt-2">
          <div class="flex items-center gap-2">
            <!-- loaded when needed, because it is large -->
            <div class="grid size-11 shrink-0 place-items-center">
              <svelte:boundary>
                {const { default: ColorPicker } =
                  await import('./ColorPickerBlossom.svelte')}
                <ColorPicker bind:value={createColor} coreSize={32} />
                {#snippet pending()}{/snippet}
                <!-- the tag gets the default color -->
                {#snippet failed()}{/snippet}
              </svelte:boundary>
            </div>
            <input
              class="input h-11 w-20"
              bind:value={createEmoji}
              placeholder="Emoji"
              maxlength="8"
              aria-label="Emoji"
            />
            <button
              class="btn preset-outlined-success-500 h-11 min-w-0 flex-1"
              type="submit"
              disabled={isSaving || !onCreateTags}
            >
              <Check class="size-4 shrink-0" />
              <span class="truncate">Create “{trimmedSearchQuery}”</span>
            </button>
          </div>
        </div>
      {/if}
    </div>
  </form>
{/snippet}

{#if inline}
  <div class={className} {...rest}>
    {@render pickerForm()}
  </div>
{:else}
  <div
    bind:this={containerElement}
    class={['w-full min-w-0', className]}
    data-mode={editable ? 'editable' : 'display'}
    {...rest}
  >
    <div
      class="flex min-w-0 items-center gap-1 overflow-hidden"
      role="group"
      aria-label="Tags"
    >
      {#each tags as tag, index (tag.id)}
        <span
          bind:this={chipElements[index]}
          class={[index >= visibleTagCount && 'invisible absolute']}
          aria-hidden={index >= visibleTagCount}
        >
          {@render tagChip(tag)}
        </span>
      {/each}

      {#if hiddenTagCount > 0}
        <LazyPopup
          kind="popover"
          class="flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center"
          aria-label={`Show ${hiddenTagCount} more tags`}
        >
          {#snippet trigger()}
            <span class="chip preset-tonal">+{hiddenTagCount}</span>
          {/snippet}

          <Popover.Content
            class="max-h-[min(16rem,var(--available-height,16rem))] w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-2 shadow-lg"
          >
            <div class={['flex flex-wrap gap-1.5', onOpen && 'gap-y-4 py-2']}>
              {#each tags as tag (tag.id)}
                {@render tagChip(tag)}
              {/each}
            </div>
          </Popover.Content>
        </LazyPopup>
      {/if}
      {#if editable}
        <LazyPopup
          kind="popover"
          bind:open={isPickerOpen}
          class="group flex size-11 shrink-0 items-center justify-center"
          aria-label="Edit tags"
          title="Edit tags"
        >
          {#snippet trigger()}
            <Pencil class="size-4 opacity-50 group-hover:opacity-100" />
          {/snippet}

          <Popover.Content
            class="w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg"
          >
            {@render pickerForm()}
          </Popover.Content>
        </LazyPopup>
      {/if}
    </div>

    <span
      bind:this={overflowMeasureElement}
      class="chip preset-tonal invisible absolute min-w-11 whitespace-nowrap"
      aria-hidden="true"
    >
      +{tags.length}
    </span>
  </div>
{/if}
