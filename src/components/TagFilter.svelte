<!-- Limits words to tags: the tags chosen so far, how they combine, and the picker for more. -->
<script lang="ts">
  import {
    changeFilter,
    toggleTag,
    type CardFilter,
  } from '@/lib/flashcard/filter'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right'
  import Plus from '@lucide/svelte/icons/plus'
  import { tagLabel } from '@/lib/tags/arrange-tags'
  import { ACTION_BUTTON } from './ActionButton.svelte'
  import FilterChip from './FilterChip.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import PopoverCard from './PopoverCard.svelte'
  import RemovableChip from './RemovableChip.svelte'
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
  <TagsPicker tags={chosen} {options} onAssignTags={add} />
{/snippet}

{#snippet chips()}
  {#if chosen.length > 1}
    <span class="animate-rise-in order-first shrink-0">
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
    <RemovableChip
      isFirst
      text={tagLabel(tag)}
      label={`Remove filter ${tag.name}`}
      onclick={() => onChange(toggleTag(filter, tag.id))}
    />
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
    <LazyPopup kind="popover" class={ACTION_BUTTON} aria-label="Filter by tag">
      {#snippet trigger()}
        <Plus class="size-4" />
        Tag
      {/snippet}
      <PopoverCard>{@render picker()}</PopoverCard>
    </LazyPopup>
  {/if}
  {@render chips()}
{/if}
