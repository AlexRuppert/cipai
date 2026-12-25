<!-- A word that AI named as similar: its entry in the dictionary, and how it differs. -->
<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import type { SimilarWord } from '@/lib/dictionary/explanation'
  import type { ComparedWord } from '@/lib/llm/parseComparison'
  import { openComparison } from '@/stores/comparison'
  import { GitCompareArrows } from '@lucide/svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import AddableWord from './AddableWord.svelte'
  import TextDisplay from './TextDisplay.svelte'

  interface Props {
    word: SimilarWord
    /** The explained word. */
    to: ComparedWord
  }
  let { word, to }: Props = $props()

  const added = new SvelteSet<string>()
  let isAdding = $state<boolean>(false)

  async function add(id: number, key: string) {
    isAdding = true
    const count = await FlashcardsApi.createMany([id])
    isAdding = false
    if (count !== null) added.add(key)
  }
</script>

{#snippet compareButton(other: ComparedWord)}
  <button
    type="button"
    class="btn-icon size-11 shrink-0"
    aria-label={`Compare with ${other.charText}`}
    title="Compare"
    onclick={() =>
      openComparison(
        [to, other].map(({ charText, pinyinText }) => ({
          charText,
          pinyinText,
        })),
      )}
  >
    <GitCompareArrows class="size-4 opacity-60" />
  </button>
{/snippet}

{#snippet withoutEntry()}
  <li class="flex items-center">
    <div class="min-w-0 grow py-1">
      <TextDisplay
        class="text-sm"
        charText={word.charText}
        pinyinText={word.pinyinText}
        characterViewOptions={{ showColor: true, showPinyin: true }}
      />
      <p class="text-xs opacity-60">{word.difference}</p>
    </div>
    {@render compareButton(word)}
  </li>
{/snippet}

<svelte:boundary>
  {const entry = $derived(await LocalDictionaryApi.findWord(word))}
  {#if entry}
    <AddableWord
      word={entry}
      reason={word.difference}
      addedKeys={new Set([
        ...added,
        ...(entry.hasFlashcards ? [entry.key] : []),
      ])}
      isDisabled={isAdding}
      onAdd={() => add(entry.id, entry.key)}
      onAdded={(key) => added.add(key)}
    >
      {#snippet menu()}{@render compareButton(entry)}{/snippet}
    </AddableWord>
  {:else}
    {@render withoutEntry()}
  {/if}
  {#snippet pending()}
    <li class="h-13" aria-busy="true"></li>
  {/snippet}
  {#snippet failed()}{@render withoutEntry()}{/snippet}
</svelte:boundary>
