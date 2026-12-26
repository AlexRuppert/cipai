<!-- What makes a sentence hard, by AI, with asking again and deleting. -->
<script lang="ts">
  import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
  import { RotateCw, Trash2 } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    explanation: SentenceExplanation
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
    {#each explanation.grammar as { pattern, explanation: effect }}
      <p>
        <span class="block font-medium">{pattern}</span>
        <span class="opacity-70">{effect}</span>
      </p>
    {/each}
    {#each explanation.words as { word, meaning }}
      {#snippet content()}
        <span class="text-lg" lang="zh">{word}</span>
        <span class="opacity-70">{meaning}</span>
      {/snippet}
      {@render wordElement(word, content)}
    {/each}
  </div>
  {@render iconButton('Explain the sentence again', RotateCw, onAgain)}
  {@render iconButton('Delete this explanation', Trash2, onDelete)}
</div>
