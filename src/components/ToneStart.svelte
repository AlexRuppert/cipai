<!-- Before a round of the tone training: the progress, and one button to start. -->
<script lang="ts">
  import type { Skill } from '@/lib/tones/settings'
  import { countGroups, isBeginner, type Sound } from '@/lib/tones/training'
  import { groupNames, WORDING } from '@/lib/tones/wording'
  import { toneProgress } from '@/stores/tones'
  import X from '@lucide/svelte/icons/x'
  import FilterChip from './FilterChip.svelte'
  import MainButton from './MainButton.svelte'
  import ToneOverview from './ToneOverview.svelte'

  interface Props {
    skill: Skill
    onSelect: (sound: Sound) => void
    onStart: () => void
  }
  let { skill, onSelect, onStart }: Props = $props()

  const progress = $derived(toneProgress[skill])
  const training = $derived(progress.training)
  const wording = $derived(WORDING[skill])
  const counts = $derived(countGroups(training))
  const group = $derived(training.group)
</script>

<div class="min-h-0 grow overflow-y-auto overscroll-contain px-4 pt-2 pb-4">
  <div
    class="animate-rise-in mx-auto grid max-w-md grid-cols-[minmax(0,1fr)] gap-4"
  >
    {#if isBeginner(training)}
      <p>{wording.intro} The words come from your library first.</p>
    {/if}
    <ToneOverview unknown={wording.unknown} {training} {onSelect} />
  </div>
</div>
<!-- near the thumb, above the footer -->
<div class="flex shrink-0 flex-col items-center gap-1 px-2 pt-2 pb-4">
  {#if group !== 'all'}
    {const name = $derived(groupNames(skill)[group])}
    <FilterChip
      label={`Train all tones instead of: ${name}`}
      onclick={() => progress.saveGroup('all')}
    >
      {name}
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
