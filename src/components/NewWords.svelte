<!-- The words of a practice sentence that are not in the library yet, to add with one tap. -->
<script lang="ts">
  import type { MarkedWord } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import Plus from '@lucide/svelte/icons/plus'
  import ActionButton from './ActionButton.svelte'
  import AddableWord from './AddableWord.svelte'

  interface Props {
    /** All words that are shown, new or not. */
    shown: MarkedWord[]
    words: GrammarWords
  }
  let { shown, words }: Props = $props()

  const found = $derived(words.newIn(shown))
  const missing = $derived(words.missing(shown))
</script>

{#if found.length}
  <section class="animate-rise-in">
    <div class="flex min-h-11 items-center justify-between gap-2">
      <h3 class="heading">New words</h3>
      {#if missing.length > 1}
        <ActionButton
          isDisabled={words.isAdding}
          onclick={() => words.add(missing)}
        >
          <Plus class="size-4" />
          Add all {missing.length}
        </ActionButton>
      {/if}
    </div>
    <ul class="divide-y divide-surface-500/20">
      {#each found as word (word.key)}
        <AddableWord
          {word}
          addedKeys={words.addedKeys}
          isDisabled={words.isAdding}
          onAdd={() => words.add([word])}
          onAdded={(key) => words.addedKeys.add(key)}
        />
      {/each}
    </ul>
  </section>
{/if}
