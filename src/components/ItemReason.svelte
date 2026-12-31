<!-- Why something was asked, shown with the answer, and a way to never ask it again. -->
<script lang="ts">
  import type { TrainingProgress } from '@/lib/training/progress'

  interface Props {
    item: string
    reason: string
    progress: Omit<TrainingProgress, 'save'>
  }
  let { item, reason, progress }: Props = $props()

  const isLeftOut = $derived(progress.training.leftOut.includes(item))
</script>

<div class="-mb-2 flex items-center justify-between gap-3 text-sm">
  <p class="text-surface-300">
    {isLeftOut ? 'Will not be asked again' : `Why: ${reason}`}
  </p>
  <button
    type="button"
    class="h-11 min-w-11 shrink-0 text-right text-primary-300"
    onclick={() => progress.switchLeftOut(item)}
  >
    {isLeftOut ? 'Undo' : 'Do not ask again'}
  </button>
</div>
