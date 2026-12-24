<!-- Instead of content: why there is none, and what to do about it. -->
<script lang="ts">
  interface Props {
    text: string
    action?: string
    onAction?: () => void
  }
  let { text, action, onAction }: Props = $props()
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
</div>
