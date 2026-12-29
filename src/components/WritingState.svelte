<!-- What became of something that AI writes, until it is saved. Empty without it. -->
<script lang="ts">
  import type { AiStatus } from '@/stores/ai-answers'
  import Bot from '@lucide/svelte/icons/bot'
  import AiProblem from './AiProblem.svelte'

  interface Props {
    /** `unsaved` is paid for but could not be saved. */
    status: AiStatus & { isBusy?: boolean; unsaved?: unknown }
    /** What is written, such as "your text". */
    name: string
    onSaveAgain: () => void
    onDismiss: () => void
  }
  let { status, name, onSaveAgain, onDismiss }: Props = $props()
</script>

{#if status.isBusy}
  <p
    class="animate-rise-in flex min-h-11 items-center gap-2 text-sm"
    role="status"
  >
    <Bot
      class="size-4 animate-pulse text-violet-300 motion-reduce:animate-none"
    />
    {status.unsaved ? 'Saving' : 'Writing'}
    {name}…
  </p>
{:else}
  <AiProblem {status}>
    {#if status.unsaved}
      <button
        type="button"
        class="h-11 px-2 text-primary-400"
        onclick={onSaveAgain}
      >
        Save again
      </button>
    {/if}
    <button type="button" class="h-11 px-2 opacity-70" onclick={onDismiss}>
      {status.unsaved ? 'Discard' : 'Close'}
    </button>
  </AiProblem>
{/if}
