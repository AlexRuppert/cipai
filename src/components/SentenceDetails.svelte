<!-- The parts of a sentence and what is worth knowing about it, by AI, with asking again and deleting. -->
<script lang="ts">
  import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
  import type { SentencePiece } from '@/lib/reader/sentence-parts'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { Snippet } from 'svelte'
  import AiAnswerActions from './AiAnswerActions.svelte'
  import GrammarNote from './GrammarNote.svelte'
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

<div class="flex items-start wrap-anywhere">
  <div class="grid min-w-0 grow gap-2 py-1 text-sm">
    {@render children?.()}
    {#if explanation.parts}
      <SentenceParts parts={explanation.parts} {pieces} {addedKeys} {onAdded} />
    {/if}
    {#if explanation.note}<p>{explanation.note}</p>{/if}
    {#each explanation.grammar as note}<GrammarNote {note} />{/each}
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
    <AiAnswerActions
      againLabel="Explain the sentence again"
      deleteLabel="Delete this explanation"
      isBusy={isLoading}
      {onAgain}
      {onDelete}
    />
  </div>
</div>
