<!-- What is done rarely with many words. What cannot be undone is set apart at the end. -->
<script lang="ts">
  import { count } from '@/lib/statistics/texts'
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import BottomSheet from './BottomSheet.svelte'
  import SaveFileButton from './SaveFileButton.svelte'

  interface Props {
    total: number
    /** How many of them were reviewed; the others have nothing to reset. */
    withProgress: number
    onLoadFile: () => Promise<File | null>
    onReset: () => void
    onRemove: () => void
    onClose: () => void
  }
  let { total, withProgress, onLoadFile, onReset, onRemove, onClose }: Props =
    $props()

  /** The sheet closes first, because each opens another dialog. */
  function leaveTo(open: () => void) {
    onClose()
    open()
  }
</script>

<BottomSheet title={`With ${count(total, 'word')}`} {onClose}>
  <SaveFileButton
    label="Export for Anki"
    class="w-full justify-start"
    load={onLoadFile}
  />
  <section class="mt-6 border-t border-surface-500/30 pt-3">
    <h3 class="heading pb-2 text-sm">Cannot be undone</h3>
    <div class="grid gap-2">
      <button
        type="button"
        class="btn preset-tonal h-11 justify-start text-sm"
        disabled={!withProgress}
        onclick={() => leaveTo(onReset)}
      >
        <RotateCcw class="size-4" />
        Reset progress…
      </button>
      <button
        type="button"
        class="btn preset-tonal h-11 justify-start text-sm text-error-100"
        disabled={!total}
        onclick={() => leaveTo(onRemove)}
      >
        <Trash2 class="size-4" />
        Remove from library…
      </button>
    </div>
  </section>
  {#snippet footer()}
    <Dialog.CloseTrigger class="btn preset-tonal h-11 flex-1">
      Close
    </Dialog.CloseTrigger>
  {/snippet}
</BottomSheet>
