<!-- One row: all filters that are on, and the tags, each one tap away. -->
<script lang="ts">
  import {
    describeConditions,
    toggleTag,
    type CardFilter,
  } from '@/lib/flashcard/filter'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { SlidersHorizontal, X } from '@lucide/svelte'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    filter: CardFilter
    tags: TagDto.Output.Get[]
    onChange: (filter: CardFilter) => void
    onOpenPanel: () => void
  }
  let { filter, tags, onChange, onOpenPanel }: Props = $props()
</script>

<div
  class="flex gap-1.5 overflow-x-auto overscroll-x-contain px-2 [scrollbar-width:none]"
  role="group"
  aria-label="Filters"
>
  <FilterChip onclick={onOpenPanel} label="Filter and sort">
    <SlidersHorizontal class="size-4" />
    Filter
  </FilterChip>
  {#each describeConditions(filter) as { label, without } (label)}
    <FilterChip
      isOn
      label={`Remove filter ${label}`}
      onclick={() => onChange(without)}
    >
      {label}
      <X class="size-3.5" />
    </FilterChip>
  {/each}
  {#each tags as tag (tag.id)}
    <FilterChip
      isOn={filter.tagIds?.includes(tag.id) ?? false}
      color={tag.color}
      onclick={() => onChange(toggleTag(filter, tag.id))}
    >
      <span class="max-w-48 truncate">
        {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
      </span>
    </FilterChip>
  {/each}
</div>
