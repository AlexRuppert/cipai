<!-- What was just done, with the way back. Put it into an element with `role="status"`. -->
<script lang="ts">
  import Undo2 from '@lucide/svelte/icons/undo-2'
  import ActionButton from './ActionButton.svelte'

  interface Props {
    text: string
    /** What a tap takes back. */
    label: string
    isDisabled?: boolean
    onUndo: () => void
  }
  let { text, label, isDisabled, onUndo }: Props = $props()
</script>

<div class="animate-rise-in flex min-w-0 flex-1 items-center gap-2 text-sm">
  <span class="min-w-0 flex-1 truncate opacity-70">{text}</span>
  <ActionButton {label} {isDisabled} onclick={onUndo}>
    <Undo2 class="size-4" />
    Undo
  </ActionButton>
</div>
