<!-- One row: ways to add filters, then all that are on, each removed with one tap. -->
<script lang="ts">
  import { describeConditions, type CardFilter } from '@/lib/flashcard/filter'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { SlidersHorizontal, X } from '@lucide/svelte'
  import FilterChip from './FilterChip.svelte'
  import TagFilter from './TagFilter.svelte'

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
  <TagFilter {tags} {filter} {onChange} />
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
