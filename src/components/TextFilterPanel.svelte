<!-- Open for as long as it exists. Every choice applies at once, behind the panel. -->
<script lang="ts">
  import {
    changeTextFilter,
    isTextFiltered,
    LEVELS,
    ORIGIN_LABELS,
    PERIODS,
    PROGRESS_LABELS,
    Progresses,
    SHARES,
    startOfPeriod,
    TEXT_SORT_LABELS,
    TextSorts,
    toggleIn,
    type TextFilter,
    type TextSort,
  } from '@/lib/reader/text-filter'
  import { describeLevel } from '@/lib/reader/reading'
  import { TextOrigins } from '@/lib/reader/text-origin'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'
  import BottomSheet from './BottomSheet.svelte'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    filter: TextFilter
    sort: TextSort
    /** How many texts are shown. */
    total: number
    onChange: (filter: TextFilter) => void
    onSort: (sort: TextSort) => void
    onClose: () => void
  }
  let { filter, sort, total, onChange, onSort, onClose }: Props = $props()

  const set = (patch: TextFilter) => onChange(changeTextFilter(filter, patch))
</script>

{#snippet section(title: string, hint: string, chips: Snippet)}
  <section>
    <h3 class="text-sm font-medium">{title}</h3>
    {#if hint}
      <p class="text-xs opacity-60">{hint}</p>
    {/if}
    <div class="flex flex-wrap gap-x-1.5" role="group" aria-label={title}>
      {@render chips()}
    </div>
  </section>
{/snippet}

{#snippet dateField(label: string, key: 'from' | 'to')}
  <label class="min-w-0 flex-1 text-sm">
    <span class="opacity-70">{label}</span>
    <input
      class="input h-11 w-full min-w-0 text-base"
      type="date"
      min={key === 'to' ? filter.from : undefined}
      max={key === 'from' ? filter.to : undefined}
      value={filter[key] ?? ''}
      onchange={(event) => set({ [key]: event.currentTarget.value })}
    />
  </label>
{/snippet}

<BottomSheet title="Filter and sort" {onClose}>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-2">
    {#snippet sorts()}
      {#each TextSorts as option (option)}
        <FilterChip isOn={sort === option} onclick={() => onSort(option)}>
          {TEXT_SORT_LABELS[option]}
        </FilterChip>
      {/each}
    {/snippet}
    {@render section('Order', '', sorts)}

    {#snippet kinds()}
      {#each TextOrigins as origin (origin)}
        {const isOn = $derived(filter.origin === origin)}
        <FilterChip
          {isOn}
          onclick={() => set({ origin: isOn ? undefined : origin })}
        >
          {ORIGIN_LABELS[origin]}
        </FilterChip>
      {/each}
      {#each Progresses as progress (progress)}
        {const isOn = $derived(filter.progress === progress)}
        <FilterChip
          {isOn}
          onclick={() => set({ progress: isOn ? undefined : progress })}
        >
          {PROGRESS_LABELS[progress]}
        </FilterChip>
      {/each}
    {/snippet}
    {@render section('Texts', '', kinds)}

    {#snippet levels()}
      {#each LEVELS as level (level)}
        <FilterChip
          isOn={filter.levels?.includes(level) ?? false}
          label={describeLevel(level)}
          onclick={() => onChange(toggleIn(filter, 'levels', level))}
        >
          {describeLevel(level).replace('≈ HSK ', '')}
        </FilterChip>
      {/each}
    {/snippet}
    {@render section(
      'HSK level',
      'A rough guess. Short texts have none.',
      levels,
    )}

    {#snippet shares()}
      {#each SHARES as { label }, index (label)}
        <FilterChip
          isOn={filter.shares?.includes(index) ?? false}
          onclick={() => onChange(toggleIn(filter, 'shares', index))}
        >
          {label}
        </FilterChip>
      {/each}
    {/snippet}
    {@render section('Known words', '', shares)}

    {#snippet periods()}
      {#each PERIODS as days (days)}
        {const from = $derived(startOfPeriod(days))}
        {const isOn = $derived(filter.from === from && !filter.to)}
        <FilterChip
          {isOn}
          onclick={() => set({ from: isOn ? '' : from, to: '' })}
        >
          Last {days} days
        </FilterChip>
      {/each}
    {/snippet}
    {@render section('Added', '', periods)}
    <div class="flex gap-2 pb-2">
      {@render dateField('From', 'from')}
      {@render dateField('To', 'to')}
    </div>
  </div>
  {#snippet footer()}
    <button
      type="button"
      class="btn preset-tonal h-11"
      disabled={!isTextFiltered(filter)}
      onclick={() => onChange({})}
    >
      Clear filters
    </button>
    <Dialog.CloseTrigger
      class="btn preset-filled-primary-500 h-11 min-w-0 flex-1"
    >
      Show {total}
      {total === 1 ? 'text' : 'texts'}
    </Dialog.CloseTrigger>
  {/snippet}
</BottomSheet>
