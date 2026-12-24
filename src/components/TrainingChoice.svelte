<!-- Whether a training asks one thing soon, or never. -->
<script lang="ts">
  import type { Choices } from '@/lib/training/choices'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    item: string
    choices: Choices
    onSoon: (item: string) => void
    onLeaveOut: (item: string) => void
  }
  let { item, choices, onSoon, onLeaveOut }: Props = $props()
</script>

<div class="flex flex-wrap gap-x-2" role="group" aria-label="Training">
  <FilterChip isOn={choices.soon.includes(item)} onclick={() => onSoon(item)}>
    Train soon
  </FilterChip>
  <FilterChip
    isOn={choices.leftOut.includes(item)}
    onclick={() => onLeaveOut(item)}
  >
    Do not ask
  </FilterChip>
</div>
