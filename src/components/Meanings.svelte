<!-- The meanings of a word: the most important ones, and the others on a tap. -->
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { splitMeanings } from '@/lib/dictionary/meanings'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'

  interface Props {
    /** With corrections and what AI added. */
    word: Pick<PhraseDto.Output.Get, 'definitions' | 'explanation'>
    class?: CustomElement['class']
  }
  let { word, class: className }: Props = $props()

  let isOpen = $state<boolean>(false)
  const split = $derived(splitMeanings(word))
</script>

{#snippet list(meanings: string[], hasMore: boolean, itemClass = '')}
  {#each meanings as meaning, index (index)}
    <span class={['max-w-[calc(100%-2em)]', itemClass]}>{meaning}</span>
    {#if hasMore || index < meanings.length - 1}
      <span class={['mx-1 pt-px font-thin text-orange-300', itemClass]}>/</span>
    {/if}
  {/each}
{/snippet}

<p class={['flex grow flex-wrap gap-1 px-2 py-4 leading-4', className]}>
  {@render list(split.first, split.rest.length > 0)}
  {#if split.rest.length}
    {#if isOpen}{@render list(split.rest, false, 'animate-rise-in')}{/if}
    <!-- higher than its line, for the finger -->
    <button
      type="button"
      class="-my-3.5 min-h-11 px-2 text-sm text-primary-400"
      aria-expanded={isOpen}
      onclick={(event) => {
        // in a review, a tap on the card shows the answer
        event.stopPropagation()
        isOpen = !isOpen
      }}
    >
      {isOpen ? 'Fewer' : `+${split.rest.length} more`}
    </button>
  {/if}
</p>
