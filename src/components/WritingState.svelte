<!-- What became of the text that AI writes, until it is saved. Empty without one. -->
<script lang="ts">
  import { dismissWriting, writing } from '@/stores/written-text'
  import Bot from '@lucide/svelte/icons/bot'
  import AiKeyNeeded from './AiKeyNeeded.svelte'

  interface Props {
    onSaveAgain: () => void
  }
  let { onSaveAgain }: Props = $props()

  const { isBusy, needsKey, error, unsaved } = $derived(writing.value)
</script>

{#if isBusy}
  <p
    class="animate-rise-in flex items-center justify-center gap-2 py-2 text-sm"
    role="status"
  >
    <Bot
      class="size-4 animate-pulse text-violet-300 motion-reduce:animate-none"
    />
    {unsaved ? 'Saving your text…' : 'Writing your text…'}
  </p>
{:else if needsKey}
  <AiKeyNeeded />
{:else if error}
  <div class="animate-rise-in flex flex-wrap items-center gap-x-2" role="alert">
    <p class="min-w-0 flex-1 text-sm text-amber-300">{error}</p>
    {#if unsaved}
      <button
        type="button"
        class="h-11 px-2 text-sm text-primary-400"
        onclick={onSaveAgain}
      >
        Save again
      </button>
    {/if}
    <button
      type="button"
      class="h-11 px-2 text-sm opacity-70"
      onclick={dismissWriting}
    >
      {unsaved ? 'Discard' : 'Close'}
    </button>
  </div>
{/if}
