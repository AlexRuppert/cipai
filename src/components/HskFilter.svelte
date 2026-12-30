<!-- Limits words to HSK levels. Used in the library and before a session. -->
<script lang="ts">
  import { HSK_LEVELS, nameOfLevel } from '@/lib/dictionary/hsk'
  import {
    toggleHsk,
    toggleHskEstimates,
    type CardFilter,
  } from '@/lib/flashcard/filter'
  import ChipSection from './ChipSection.svelte'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    filter: CardFilter
    /** Only these levels, with the number of words that are due. All without it. */
    due?: { level: number; count: number }[]
    onChange: (filter: CardFilter) => void
  }
  let { filter, due, onChange }: Props = $props()

  const options: { level: number; count?: number }[] = $derived(
    due ?? HSK_LEVELS.map((level) => ({ level })),
  )
</script>

<ChipSection
  title="HSK level"
  hint="≈ adds words whose level is only estimated."
  level={3}
>
  {#each options as { level, count } (level)}
    <FilterChip
      isOn={filter.hsk?.includes(level) ?? false}
      label={`HSK ${nameOfLevel(level)}${count === undefined ? '' : `, ${count} due`}`}
      onclick={() => onChange(toggleHsk(filter, level))}
    >
      {nameOfLevel(level)}
      {#if count !== undefined}
        <span class="text-xs tabular-nums opacity-70">{count}</span>
      {/if}
    </FilterChip>
  {/each}
  <FilterChip
    isOn={filter.hskEstimated ?? false}
    label="Also words whose level is only estimated"
    isDisabled={!filter.hsk?.length}
    onclick={() => onChange(toggleHskEstimates(filter))}
  >
    ≈
  </FilterChip>
</ChipSection>
