<!-- One item of a training: how well it is known, and whether to train it. -->
<script lang="ts">
  import { count } from '@/lib/count'
  import type { TrainingProgress } from '@/lib/training/progress'
  import BottomSheet from './BottomSheet.svelte'
  import TrainingChoice from './TrainingChoice.svelte'

  interface Props {
    item: string
    name: string
    /** What to call what was never asked. */
    unknown: string
    progress: Omit<TrainingProgress, 'save'>
    onClose: () => void
  }
  let { item, name, unknown, progress, onClose }: Props = $props()

  const answers = $derived(progress.training.answers[item]?.slice(-5) ?? [])
</script>

<BottomSheet title={name} {onClose}>
  <p class="pb-2 text-sm opacity-80">
    {#if answers.length}
      Right in {answers.filter((isRight) => isRight).length} of the last
      {count(answers.length, 'answer')}.
    {:else}
      {unknown}.
    {/if}
  </p>
  <TrainingChoice
    {item}
    choices={progress.training}
    onSoon={progress.switchSoon}
    onLeaveOut={progress.switchLeftOut}
  />
</BottomSheet>
