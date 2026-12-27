<!-- A word that AI named as similar: its entry in the dictionary, and how it differs. -->
<script lang="ts">
  import type { SimilarWord } from '@/lib/dictionary/explanation'
  import type { ComparedWord } from '@/lib/llm/parseComparison'
  import { openComparison } from '@/stores/comparison'
  import GitCompareArrows from '@lucide/svelte/icons/git-compare-arrows'
  import NamedWord from './NamedWord.svelte'

  interface Props {
    word: SimilarWord
    /** The explained word. */
    to: ComparedWord
  }
  let { word, to }: Props = $props()
</script>

<NamedWord {word} reason={word.difference}>
  {#snippet action(other)}
    <button
      type="button"
      class="btn-icon size-11 shrink-0"
      aria-label={`Compare with ${other.charText}`}
      title="Compare"
      onclick={() => openComparison([to, other])}
    >
      <GitCompareArrows class="size-4 opacity-60" />
    </button>
  {/snippet}
</NamedWord>
