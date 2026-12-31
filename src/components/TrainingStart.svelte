<!-- Before a round of a training: the progress, and one button to start. -->
<script lang="ts">
  import type { TrainingGroup } from '@/lib/training/choices'
  import X from '@lucide/svelte/icons/x'
  import type { Snippet } from 'svelte'
  import FilterChip from './FilterChip.svelte'
  import MainButton from './MainButton.svelte'

  interface Props {
    /** What a round is, for beginners. */
    intro?: string
    group: TrainingGroup
    names: Record<TrainingGroup, string>
    counts: Record<TrainingGroup, number>
    /** Such as "tones". */
    what: string
    onAll: () => void
    onStart: () => void
    /** The progress. */
    children: Snippet
  }
  let { intro, group, names, counts, what, onAll, onStart, children }: Props =
    $props()
</script>

<div class="min-h-0 grow overflow-y-auto overscroll-contain px-4 pt-2 pb-4">
  <div
    class="animate-rise-in mx-auto grid max-w-md grid-cols-[minmax(0,1fr)] gap-4"
  >
    {#if intro}<p>{intro}</p>{/if}
    {@render children()}
  </div>
</div>
<!-- near the thumb, above the footer -->
<div class="flex shrink-0 flex-col items-center gap-1 px-2 pt-2 pb-4">
  {#if group !== 'all'}
    <FilterChip
      label={`Train all ${what} instead of: ${names[group]}`}
      onclick={onAll}
    >
      {names[group]}
      <span class="opacity-70">{counts[group]}</span>
      <X class="size-3.5 opacity-70" />
    </FilterChip>
    {#if !counts[group] && counts.all}
      <p class="pb-1 text-center text-sm text-surface-300" role="status">
        None are left in this group, so the next round uses all.
      </p>
    {/if}
  {/if}
  <MainButton isDisabled={!counts.all} onclick={onStart}>Start</MainButton>
</div>
