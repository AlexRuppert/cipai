<!-- The words selected in search and library, above the footer. -->
<script lang="ts">
  import { toggleWord } from '@/lib/llm/word-selection'
  import { openComparison, wordsToCompare } from '@/stores/comparison'
  import { X } from '@lucide/svelte'

  const words = $derived(wordsToCompare.value)

  function remove(word: (typeof words)[number]) {
    wordsToCompare.value = toggleWord(words, word) ?? words
  }
</script>

{#if words.length}
  <div
    class="animate-rise-in mx-auto flex w-full max-w-md items-center gap-1 px-2 pt-1"
    role="group"
    aria-label="Words to compare"
  >
    <div class="flex min-w-0 grow gap-1 overflow-x-auto">
      {#each words as word (word.charText + word.pinyinText)}
        <button
          type="button"
          class="flex h-11 shrink-0 items-center gap-1 rounded-lg px-2 preset-tonal"
          aria-label={`Remove ${word.charText}`}
          onclick={() => remove(word)}
        >
          <span lang="zh">{word.charText}</span>
          <X class="size-3.5 opacity-60" />
        </button>
      {/each}
    </div>
    <button
      type="button"
      class="btn preset-filled-primary-500 h-11 shrink-0 px-4"
      disabled={words.length < 2}
      onclick={() => openComparison(words)}
    >
      {words.length < 2 ? 'Select another' : `Compare ${words.length}`}
    </button>
    <button
      type="button"
      class="btn-icon size-11 shrink-0 opacity-60"
      aria-label="Clear selection"
      title="Clear selection"
      onclick={() => (wordsToCompare.value = [])}
    >
      <X class="size-4" />
    </button>
  </div>
{/if}
