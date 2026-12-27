<!-- Lets AI write the entries for words of a list that the dictionary lacks. -->
<script lang="ts">
  import { count } from '@/lib/statistics/texts'
  import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
  import { listLookup, lookUpWords, stopLookup } from '@/stores/list-lookup'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import AiKeyNeeded from './AiKeyNeeded.svelte'
  import LoadingBar from './LoadingBar.svelte'

  interface Props {
    listId: number
    /** The missing words. */
    words: WordListDto.Output.Word[]
  }
  let { listId, words }: Props = $props()

  const lookup = $derived(listLookup.value)
  const isMine = $derived(lookup.listId === listId)
</script>

<div class="relative pb-2">
  {#if lookup.isBusy && isMine}
    <LoadingBar />
    <div class="flex min-h-11 items-center gap-2" role="status">
      <p class="flex-1 text-sm">
        {lookup.isStopping
          ? 'Stopping after these words…'
          : `AI looks up the words: ${lookup.done} of ${lookup.total}`}
      </p>
      <button
        type="button"
        class="btn preset-tonal h-11 text-sm"
        disabled={lookup.isStopping}
        onclick={stopLookup}
      >
        Stop
      </button>
    </div>
  {:else}
    <button
      type="button"
      class="btn preset-tonal h-11 max-w-full text-sm text-violet-200"
      disabled={lookup.isBusy}
      onclick={() => lookUpWords(listId, words)}
    >
      <Sparkles class="size-4" />
      Look up {count(words.length, 'word')} with AI
    </button>
    {#if lookup.isBusy}
      <p class="pt-1 text-sm opacity-60">AI is still busy with another list.</p>
    {/if}
  {/if}
  {#if isMine}
    {#if lookup.needsKey}<AiKeyNeeded />{/if}
    {#if lookup.error}
      <p class="animate-rise-in pt-1 text-sm text-error-400" role="alert">
        {lookup.error}
        {lookup.unsaved
          ? 'Try again: they are not asked for a second time.'
          : 'What was found before is saved.'}
      </p>
    {/if}
    {#if lookup.missed && !lookup.isBusy}
      <p class="pt-1 text-sm opacity-60">
        AI knew nothing about {count(lookup.missed, 'word')}.
      </p>
    {/if}
  {/if}
</div>
