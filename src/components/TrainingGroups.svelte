<!-- What the rounds of a training come from. -->
<script lang="ts">
  import { TRAINING_GROUPS, type TrainingGroup } from '@/lib/training/choices'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    label: string
    names: Record<TrainingGroup, string>
    counts: Record<TrainingGroup, number>
    group: TrainingGroup
    onChoose: (group: TrainingGroup) => void
    class?: string
  }
  let {
    label,
    names,
    counts,
    group: chosen,
    onChoose,
    class: className,
  }: Props = $props()
</script>

<div class={className}>
  <div class="flex flex-wrap gap-x-2" role="group" aria-label={label}>
    {#each TRAINING_GROUPS as group (group)}
      <FilterChip
        isOn={chosen === group}
        isDisabled={!counts[group] && chosen !== group}
        onclick={() => onChoose(group)}
      >
        {names[group]}
        <span class="opacity-70">{counts[group]}</span>
      </FilterChip>
    {/each}
  </div>
  {#if !counts[chosen] && counts.all}
    <p class="text-sm opacity-70" role="status">
      None are left in this group, so the next round uses all.
    </p>
  {/if}
</div>
