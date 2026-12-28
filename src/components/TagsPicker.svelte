<!-- Assigns, removes, finds and creates tags. See CardTags for the tags of a card. -->
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import Check from '@lucide/svelte/icons/check'
  import Search from '@lucide/svelte/icons/search'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import Undo2 from '@lucide/svelte/icons/undo-2'
  import FilterChip from './FilterChip.svelte'
  import TagSuggestions from './TagSuggestions.svelte'
  import { TagsApi } from '@/lib/api/tags'
  import { findTags } from '@/lib/tags/arrange-tags'
  import type { KnownTag } from '@/lib/tags/tagging'
  import type { TaggedPhrase } from '@/stores/tag-suggestions'

  export type Tag = Pick<TagDto.Output.Get, 'id' | 'name' | 'color' | 'emoji'>
  export type TagCreateInput = Pick<Tag, 'name' | 'color' | 'emoji'>

  interface Props extends CustomElement {
    tags?: Tag[]
    /** For a popup that grows with the tags. Otherwise the height stays the same. */
    isPopup?: boolean
    /**
     * For filters: offers only these tags and creates none. The parent shows the ones
     * that are chosen.
     */
    options?: (Tag & { count?: number })[]
    /** For a parent that shows the assigned tags itself. */
    areAssignedHidden?: boolean
    /** Offers tags that AI suggests for this word. */
    suggestFor?: TaggedPhrase

    // Each changes `tags` and says whether that worked.
    onAssignTags?: (tags: Tag[]) => boolean | Promise<boolean>
    onRemoveTags?: (tags: Tag[]) => boolean | Promise<boolean>
    onCreateTags?: (tags: TagCreateInput[]) => Promise<boolean>
  }

  let {
    tags = [],
    isPopup = false,
    options,
    areAssignedHidden = false,
    suggestFor,

    onAssignTags,
    onRemoveTags,
    onCreateTags,
    class: className,
    ...rest
  }: Props = $props()

  let searchQuery = $state('')
  let searchResults = $state<Tag[]>([])
  let createColor = $state('#2563eb')
  let createEmoji = $state('')
  let isSearching = $state(false)
  let isSaving = $state(false)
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
    if (options) return

    isSearching = true
    // wait for a pause in typing, but show all tags at once
    const timer = setTimeout(() => void searchTags(query), query ? 250 : 0)
    return () => clearTimeout(timer)
  }

  $effect(() => scheduleSearch(trimmedSearchQuery))
</script>

<form
  class={['grid gap-2', className]}
  {...rest}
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
  <div class={[!isPopup && 'h-48 overflow-y-auto']}>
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
      <div class={[isPopup && 'max-h-40 overflow-y-auto']}>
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
