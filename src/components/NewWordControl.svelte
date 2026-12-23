<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'

  interface Props extends CustomElement {
    isRevealed: boolean
    onReveal: () => void
    onDone: (isKnown: boolean) => void
  }
  let {
    isRevealed,
    onReveal,
    onDone,
    class: className,
    ...rest
  }: Props = $props()
</script>

<div
  class={[
    'absolute bottom-0 left-0 right-0 flex flex-col items-center gap-3 pb-[calc(--spacing(5)+env(safe-area-inset-bottom))]',
    className,
  ]}
  {...rest}
>
  <p class="text-sm opacity-70">New word</p>
  <div class="flex gap-3">
    {#if isRevealed}
      <button
        type="button"
        class="btn btn-lg preset-filled-primary-500 rounded-full"
        onclick={() => onDone(false)}
      >
        Ask me later
      </button>
    {:else}
      <button
        type="button"
        class="btn btn-lg preset-tonal rounded-full"
        onclick={() => onDone(true)}
      >
        I know this
      </button>
      <button
        type="button"
        class="btn btn-lg preset-filled-primary-500 rounded-full"
        onclick={onReveal}
      >
        Show me
      </button>
    {/if}
  </div>
</div>
