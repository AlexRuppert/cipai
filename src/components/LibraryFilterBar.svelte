<!-- One row: ways to add filters, then all that are on, each removed with one tap. -->
<script lang="ts">
  import {
    describeConditions,
    toggleTurnedOff,
    TURNED_OFF_LABELS,
    type CardFilter,
  } from '@/lib/flashcard/filter'
  import type { NamedList } from '@/lib/word-lists/word-lists'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { CalendarOff, SlidersHorizontal, X } from '@lucide/svelte'
  import FilterChip from './FilterChip.svelte'
  import ListFilter from './ListFilter.svelte'
  import TagFilter from './TagFilter.svelte'

  interface Props {
    filter: CardFilter
    tags: TagDto.Output.Get[]
    lists: NamedList[]
    /** How many words are excluded from review; offers to show them if there are any. */
    excluded?: number
    onChange: (filter: CardFilter) => void
    onOpenPanel: () => void
  }
  let {
    filter,
    tags,
    lists,
    excluded = 0,
    onChange,
    onOpenPanel,
  }: Props = $props()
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
  <TagFilter {tags} {filter} {onChange} />
  <ListFilter {lists} {filter} {onChange} />
  {#if excluded > 0 && filter.turnedOff !== 'all'}
    <FilterChip
      label={`Show words excluded from review: ${excluded}`}
      onclick={() => onChange(toggleTurnedOff(filter, 'all'))}
    >
      <CalendarOff class="size-4" />
      {TURNED_OFF_LABELS.all}
      <span class="opacity-60">{excluded}</span>
    </FilterChip>
  {/if}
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
</div>
