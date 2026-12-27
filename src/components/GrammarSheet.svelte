<!-- A grammar point over the screen that led to it, so that a text or card is not left. -->
<script lang="ts">
  import { entryOf } from '@/lib/grammar/catalogue'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import BottomSheet from './BottomSheet.svelte'
  import LoadFailed from './LoadFailed.svelte'
  import LoadingBar from './LoadingBar.svelte'

  interface Props {
    id: string
    onOpen: (id: string) => void
    onClose: () => void
  }
  let { id, onOpen, onClose }: Props = $props()
</script>

<BottomSheet title={entryOf(id)?.title ?? 'Grammar'} {onClose}>
  <svelte:boundary>
    {const { default: GrammarPointOf } =
      await import('./GrammarPointOf.svelte')}
    <GrammarPointOf {id} {onOpen} />
    {#snippet pending()}<LoadingBar />{/snippet}
    {#snippet failed()}<LoadFailed />{/snippet}
  </svelte:boundary>
  {#snippet footer()}
    <Dialog.CloseTrigger class="btn preset-tonal h-11 flex-1">
      Close
    </Dialog.CloseTrigger>
  {/snippet}
</BottomSheet>
