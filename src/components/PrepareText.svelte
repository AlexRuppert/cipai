<!-- Asks AI for help with the whole text. Not there once every sentence has it. -->
<script lang="ts">
  import { count } from '@/lib/count'
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import AiProblem from './AiProblem.svelte'
  import CardIcon from './CardIcon.svelte'
  import LoadingBar from './LoadingBar.svelte'

  interface Props {
    loaded: LoadedText
  }
  let { loaded }: Props = $props()

  const status = $derived(loaded.helpState)
  const missing = $derived(loaded.unprepared.length)
  const progress = $derived(status?.progress)
</script>

{#if status?.isLoading || (status?.isLoaded && missing > 0)}
  <div class="relative flex items-center gap-x-3">
    <button
      type="button"
      class="btn preset-tonal h-11 shrink-0 px-3 text-violet-200"
      disabled={status.isLoading}
      onclick={() => loaded.prepare()}
    >
      <CardIcon name="sparkles" class="size-4" />
      {#if status.isLoading}
        Preparing…
        {#if progress && progress.total > 1}
          {progress.done} of {progress.total}
        {/if}
      {:else if status.help}
        Prepare {count(missing, 'more sentence')}
      {:else}
        Prepare with AI
      {/if}
    </button>
    <p class="min-w-0 text-xs opacity-70">
      Sends {status.help ? 'these sentences' : 'the text'} and the words you do not
      know well to DeepSeek.
    </p>
    {#if status.isLoading}<LoadingBar />{/if}
  </div>
{/if}
<AiProblem {status} />
