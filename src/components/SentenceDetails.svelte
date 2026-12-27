<!-- The parts of a sentence and what is worth knowing about it, by AI, with asking again and deleting. -->
<script lang="ts">
  import { entryOf, isWritten } from '@/lib/grammar/catalogue'
  import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
  import type { SentencePiece } from '@/lib/reader/sentence-parts'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import RotateCw from '@lucide/svelte/icons/rotate-cw'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import { openGrammarPoint } from '@/stores/grammar'
  import type { Snippet } from 'svelte'
  import GrammarPattern from './GrammarPattern.svelte'
  import SentenceParts from './SentenceParts.svelte'

  interface Props {
    explanation: SentenceExplanation
    /** The words of the sentence. */
    pieces: SentencePiece<PhraseDto.Output.Get>[]
    addedKeys?: ReadonlySet<string>
    onAdded?: (key: string) => void
    isLoading?: boolean
    onAgain: () => void
    onDelete: () => void
    /** Above the rest. */
    children?: Snippet
    /** Around a word that is explained, to open its card. */
    wordElement: Snippet<[word: string, content: Snippet]>
  }
  let {
    explanation,
    pieces,
    addedKeys,
    onAdded,
    isLoading = false,
    onAgain,
    onDelete,
    children,
    wordElement,
  }: Props = $props()
</script>

{#snippet iconButton(label: string, Icon: typeof Trash2, onclick: () => void)}
  <button
    type="button"
    class="btn-icon size-11 shrink-0"
    aria-label={label}
    title={label}
    disabled={isLoading}
    {onclick}
  >
    <Icon class="size-4 opacity-60" />
  </button>
{/snippet}

<div class="flex items-start wrap-anywhere">
  <div class="grid min-w-0 grow gap-2 py-1 text-sm">
    {@render children?.()}
    {#if explanation.parts}
      <SentenceParts parts={explanation.parts} {pieces} {addedKeys} {onAdded} />
    {/if}
    {#each explanation.grammar as { pattern, explanation: effect, point }}
      <div>
        {#if point && isWritten(point)}
          <button
            type="button"
            class="flex min-h-11 items-center gap-1 text-left font-medium text-primary-300"
            title={entryOf(point)?.title}
            onclick={() => (openGrammarPoint.value = point)}
          >
            <span class="min-w-0"><GrammarPattern {pattern} /></span>
            <ChevronRight class="size-4 shrink-0 opacity-60" />
          </button>
        {:else}
          <p class="font-medium"><GrammarPattern {pattern} /></p>
        {/if}
        <p>{effect}</p>
      </div>
    {/each}
    {#each explanation.words as { word, meaning }}
      {#snippet content()}
        <span class="text-lg" lang="zh">{word}</span>
        <span class="opacity-70">{meaning}</span>
      {/snippet}
      {@render wordElement(word, content)}
    {/each}
  </div>
  <!-- below each other, so that the sentence has room -->
  <div class="flex shrink-0 flex-col">
    {@render iconButton('Explain the sentence again', RotateCw, onAgain)}
    {@render iconButton('Delete this explanation', Trash2, onDelete)}
  </div>
</div>
