<!-- Instead of content: why there is none, and what to do about it. -->
<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    text: string
    action?: string
    onAction?: () => void
    /** Other buttons below. */
    children?: Snippet
  }
  let { text, action, onAction, children }: Props = $props()
</script>

<div
  class="animate-rise-in flex flex-col items-center gap-4 px-4 py-8"
  role="status"
>
  <p class="text-center opacity-70 wrap-anywhere">{text}</p>
  {#if action}
    <button
      type="button"
      class="btn preset-tonal h-11 rounded-full px-6"
      onclick={onAction}
    >
      {action}
    </button>
  {/if}
  {@render children?.()}
</div>
