<!-- Asks AI again or deletes what it answered. Two icon buttons for a row or column that is there. -->
<script lang="ts">
  import RotateCw from '@lucide/svelte/icons/rotate-cw'
  import Trash2 from '@lucide/svelte/icons/trash-2'

  interface Props {
    againLabel: string
    deleteLabel: string
    isBusy?: boolean
    onAgain: () => void
    /** Must offer to undo it, because the answer was paid for. */
    onDelete: () => void
  }
  let {
    againLabel,
    deleteLabel,
    isBusy = false,
    onAgain,
    onDelete,
  }: Props = $props()
</script>

{#snippet button(label: string, Icon: typeof Trash2, onclick: () => void)}
  <button
    type="button"
    class="btn-icon size-11 shrink-0"
    aria-label={label}
    title={label}
    disabled={isBusy}
    {onclick}
  >
    <Icon class="size-4 opacity-60" />
  </button>
{/snippet}

{@render button(againLabel, RotateCw, onAgain)}
{@render button(deleteLabel, Trash2, onDelete)}
