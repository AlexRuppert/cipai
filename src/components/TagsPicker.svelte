<!-- Assigns, removes, finds and creates tags. See CardTags for the tags of a card. -->
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import PickerCreate from './PickerCreate.svelte'
  import PickerRow from './PickerRow.svelte'
  import PickerSearch from './PickerSearch.svelte'
  import TagSuggestions from './TagSuggestions.svelte'
  import UndoLine from './UndoLine.svelte'
  import { findTags, tagLabel } from '@/lib/tags/arrange-tags'
  import { TAGS_COLORS } from '@/lib/tags/colors'
  import { nextColor, type KnownTag } from '@/lib/tags/tagging'
  import type { TaggedPhrase } from '@/stores/tag-suggestions'
  import { allTags, loadTags } from '@/stores/tags'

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
  /** Null until the user picks one. */
  let pickedColor = $state<string | null>(null)
  const createColor = $derived(pickedColor ?? nextColor(allTags.value ?? []))
  let createEmoji = $state('')
  let hasFailed = $state(false)
  let isSaving = $state(false)
  let lastRemoved = $state.raw<Tag | null>(null)

  const trimmedSearchQuery = $derived(searchQuery.trim())
  const offeredTags = $derived<(Tag & { count?: number })[]>(
    findTags(options ?? allTags.value ?? [], trimmedSearchQuery),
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

  async function load() {
    hasFailed = false
    hasFailed = !(await loadTags())
    return !hasFailed
  }

  /** Enter takes the tag with this name, or creates it; a filter takes the first match. */
  async function submitTag() {
    if (!trimmedSearchQuery || isSaving) return
    // a tag with this name may exist
    if (!options && !allTags.value && !(await load())) return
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
    pickedColor = null
    createEmoji = ''
  }

  const takeSuggestion = ({ id, ...look }: KnownTag) =>
    id === undefined ? create(look) : assignTag({ id, ...look })

  // svelte-ignore state_referenced_locally -- who gives options has loaded them
  if (!options) load()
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
      <p class="heading px-2 py-1 text-sm">Assigned tags</p>
      {#each tags as tag (tag.id)}
        <div class="flex items-center gap-2 pl-2">
          <span
            class="size-3 shrink-0 rounded-full"
            style={`background-color: ${tag.color ?? '#64748b'}`}
            aria-hidden="true"
          ></span>
          <span class="min-w-0 flex-1 truncate">{tagLabel(tag)}</span>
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
        <div class="pl-2">
          <UndoLine
            text={`Removed “${tag.name}”`}
            label={`Undo removing ${tag.name}`}
            isDisabled={isSaving}
            onUndo={() => void undoRemove(tag)}
          />
        </div>
      {/if}
    </div>
    <hr class="hr py-1" />
  {/if}
  <PickerSearch
    bind:query={searchQuery}
    placeholder={options ? 'Search tags' : 'Search or create a tag'}
    label="Search tags"
  />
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
        <p class="heading px-2 py-1 text-sm">All tags</p>
      {/if}
    {/if}
    {#if !options && !allTags.value && hasFailed}
      <div class="flex items-center gap-2 px-2 text-sm" role="alert">
        <p class="min-w-0 flex-1">Your tags could not be loaded.</p>
        <button type="button" class="h-11 px-2 text-primary-400" onclick={load}>
          Try again
        </button>
      </div>
    {:else if !options && !allTags.value}
      <p class="px-2 py-1.5 text-sm opacity-60" role="status">Loading tags…</p>
    {:else if !assignableSearchResults.length}
      {#if !trimmedSearchQuery || exactMatch || options}
        <p class="px-2 py-1.5 text-sm opacity-60">
          {trimmedSearchQuery ? 'No other tags found' : 'No other tags'}
        </p>
      {/if}
    {:else}
      <div class={[isPopup && 'max-h-40 overflow-y-auto']}>
        {#each assignableSearchResults as tag (tag.id)}
          <PickerRow
            label={tagLabel(tag)}
            color={tag.color}
            detail={tag.count}
            isDisabled={isSaving}
            onclick={() => void assignTag(tag)}
          />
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
              <ColorPicker
                bind:value={() => createColor, (color) => (pickedColor = color)}
                colors={TAGS_COLORS}
                coreSize={32}
              />
              {#snippet pending()}{/snippet}
              <!-- the tag gets the default color -->
              {#snippet failed()}{/snippet}
            </svelte:boundary>
          </div>
          <input
            class="input h-11 w-20 text-base"
            bind:value={createEmoji}
            placeholder="Emoji"
            maxlength="8"
            aria-label="Emoji"
          />
          <PickerCreate
            name={trimmedSearchQuery}
            isDisabled={isSaving || !onCreateTags}
          />
        </div>
      </div>
    {/if}
  </div>
</form>
