<!-- Ways to add filters, then all that are on, each removed with one tap. -->
<script lang="ts">
  import {
    describeConditions,
    toggleTurnedOff,
    TURNED_OFF_LABELS,
    type CardFilter,
  } from '@/lib/flashcard/filter'
  import type { NamedList } from '@/lib/word-lists/word-lists'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import CalendarOff from '@lucide/svelte/icons/calendar-off'
  import ListChecks from '@lucide/svelte/icons/list-checks'
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
  import X from '@lucide/svelte/icons/x'
  import ActionButton from './ActionButton.svelte'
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
    /** Offers to select several words. */
    onSelect?: () => void
  }
  let {
    filter,
    tags,
    lists,
    excluded = 0,
    onChange,
    onOpenPanel,
    onSelect,
  }: Props = $props()
</script>

<div class="flex flex-wrap gap-1.5 px-2" role="group" aria-label="Filters">
  <ActionButton onclick={onOpenPanel} label="Filter and sort">
    <SlidersHorizontal class="size-4" />
    Filter
  </ActionButton>
  {#if onSelect}
    <ActionButton onclick={onSelect} label="Select several words">
      <ListChecks class="size-4" />
      Select
    </ActionButton>
  {/if}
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
