<!-- What AI says about a grammar pattern in a sentence, with the way to its grammar point. -->
<script lang="ts">
  import { entryOf, isWritten } from '@/lib/grammar/catalogue'
  import type { Pattern } from '@/lib/reader/helped-text'
  import { openGrammarPoint } from '@/stores/grammar'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import GrammarPattern from './GrammarPattern.svelte'

  interface Props {
    note: Pattern
  }
  let { note }: Props = $props()

  const point = $derived(note.point)
</script>

<div>
  {#if point && isWritten(point)}
    <button
      type="button"
      class="flex min-h-11 items-center gap-1 text-left font-medium text-primary-300"
      title={entryOf(point)?.title}
      onclick={() => (openGrammarPoint.value = point)}
    >
      <span class="min-w-0"><GrammarPattern pattern={note.pattern} /></span>
      <ChevronRight class="size-4 shrink-0 opacity-60" />
    </button>
  {:else}
    <p class="font-medium"><GrammarPattern pattern={note.pattern} /></p>
  {/if}
  <p>{note.explanation}</p>
</div>
