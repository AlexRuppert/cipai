<!-- What became of the sentences that AI writes for grammar, until they are saved. Empty without any. -->
<script lang="ts">
  import { dismissSentences, sentenceWriting } from '@/stores/grammar-sentences'
  import Bot from '@lucide/svelte/icons/bot'
  import AiKeyNeeded from './AiKeyNeeded.svelte'

  interface Props {
    onSaveAgain: () => void
  }
  let { onSaveAgain }: Props = $props()

  const { isBusy, needsKey, error, unsaved } = $derived(sentenceWriting.value)
</script>

{#if isBusy}
  <p
    class="animate-rise-in flex min-h-11 items-center gap-2 text-sm"
    role="status"
  >
    <Bot
      class="size-4 animate-pulse text-violet-300 motion-reduce:animate-none"
    />
    {unsaved ? 'Saving the sentences…' : 'Writing sentences…'}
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
      onclick={dismissSentences}
    >
      {unsaved ? 'Discard' : 'Close'}
    </button>
  </div>
{/if}
