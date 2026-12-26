<!-- A word that AI named: its entry, if the dictionary has it, and what AI says about it. -->
<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import type { ComparedWord } from '@/lib/llm/parseComparison'
  import type { Snippet } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import AddableWord from './AddableWord.svelte'
  import TextDisplay from './TextDisplay.svelte'

  interface Props {
    word: ComparedWord
    reason: string
    /** What else can be done, with the word as the dictionary has it. */
    action?: Snippet<[ComparedWord]>
  }
  let { word, reason, action }: Props = $props()

  const added = new SvelteSet<string>()
  let isAdding = $state<boolean>(false)

  async function add(id: number, key: string) {
    isAdding = true
    const count = await FlashcardsApi.createMany([id])
    isAdding = false
    if (count !== null) added.add(key)
  }
</script>

{#snippet withoutEntry()}
  <li class="flex items-center">
    <div class="min-w-0 grow py-1">
      <TextDisplay
        class="text-sm"
        charText={word.charText}
        pinyinText={word.pinyinText}
        characterViewOptions={{ showColor: true, showPinyin: true }}
      />
      <p class="text-xs opacity-60">{reason}</p>
    </div>
    {@render action?.(word)}
  </li>
{/snippet}

<svelte:boundary>
  {const entry = $derived(await LocalDictionaryApi.findWord(word))}
  {#if entry}
    <AddableWord
      word={entry}
      {reason}
      addedKeys={new Set([
        ...added,
        ...(entry.hasFlashcards ? [entry.key] : []),
      ])}
      isDisabled={isAdding}
      onAdd={() => add(entry.id, entry.key)}
      onAdded={(key) => added.add(key)}
    >
      {#snippet menu()}{@render action?.(entry)}{/snippet}
    </AddableWord>
  {:else}
    {@render withoutEntry()}
  {/if}
  {#snippet pending()}
    <li class="h-13" aria-busy="true"></li>
  {/snippet}
  {#snippet failed()}{@render withoutEntry()}{/snippet}
</svelte:boundary>
