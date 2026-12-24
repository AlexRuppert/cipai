<!-- Limits words to tags: the tags chosen so far, how they combine, and the picker for more. -->
<script lang="ts">
  import {
    changeFilter,
    toggleTag,
    type CardFilter,
  } from '@/lib/flashcard/filter'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { ArrowLeftRight, Plus, X } from '@lucide/svelte'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import FilterChip from './FilterChip.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import TagsPicker from './TagsPicker.svelte'

  type Tag = TagDto.Output.Get

  interface Props {
    /** All tags that can be chosen, and those that are. */
    tags: Tag[]
    /** What the picker offers, if not all tags, with the number of words of each. */
    options?: (Tag & { count?: number })[]
    /** Shows the picker directly, for dialogs. Otherwise a button opens it. */
    inline?: boolean
    filter: CardFilter
    onChange: (filter: CardFilter) => void
  }
  let {
    tags,
    options = tags,
    inline = false,
    filter,
    onChange,
  }: Props = $props()

  const chosen = $derived(tags.filter(({ id }) => filter.tagIds?.includes(id)))

  function add([tag]: { id: number }[]) {
    if (tag) onChange(toggleTag(filter, tag.id))
    return true
  }
</script>

{#snippet picker()}
  <TagsPicker inline editable tags={chosen} {options} onAssignTags={add} />
{/snippet}

{#snippet chips()}
  {#if chosen.length > 1}
    <span class="animate-rise-in shrink-0">
      <FilterChip
        label={filter.allTags
          ? 'Words with all of these tags. Show those with any'
          : 'Words with any of these tags. Show only those with all'}
        onclick={() =>
          onChange(changeFilter(filter, { allTags: !filter.allTags }))}
      >
        {filter.allTags ? 'All of' : 'Any of'}
        <ArrowLeftRight class="size-3.5" />
      </FilterChip>
    </span>
  {/if}
  {#each chosen as tag (tag.id)}
    <span class="animate-rise-in max-w-full shrink-0">
      <FilterChip
        isOn
        label={`Remove filter ${tag.name}`}
        onclick={() => onChange(toggleTag(filter, tag.id))}
      >
        <span class="max-w-48 truncate">
          {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
        </span>
        <X class="size-3.5 shrink-0" />
      </FilterChip>
    </span>
  {/each}
{/snippet}

{#if inline}
  <div class="w-full min-w-0">
    <div class="flex flex-wrap gap-x-1.5">
      {@render chips()}
    </div>
    {@render picker()}
  </div>
{:else}
  {#if tags.length}
    <LazyPopup
      kind="popover"
      class="flex h-11 shrink-0 items-center justify-center"
      aria-label="Filter by tag"
    >
      {#snippet trigger()}
        <span
          class="flex h-8 items-center gap-1.5 rounded-full bg-surface-500/10 px-3 text-sm ring-1 ring-inset ring-surface-300-700"
        >
          <Plus class="size-4" />
          Tag
        </span>
      {/snippet}
      <Popover.Content
        class="w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg"
      >
        {@render picker()}
      </Popover.Content>
    </LazyPopup>
  {/if}
  {@render chips()}
{/if}
