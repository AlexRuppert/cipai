<!-- The sentences that AI wrote for a grammar point with the words of the user, and asking for more. -->
<script lang="ts">
  import { readWords, type GrammarPoint } from '@/lib/grammar/grammar'
  import { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import {
    MAX_OWN_SENTENCES,
    SENTENCES_AT_ONCE,
  } from '@/lib/grammar/own-sentences'
  import {
    dismissSentences,
    loadOwnSentences,
    ownSentences,
    removeSentence,
    saveSentencesAgain,
    sentenceWriting,
    writeSentences,
  } from '@/stores/grammar-sentences'
  import Bot from '@lucide/svelte/icons/bot'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import { untrack } from 'svelte'
  import ActionButton from './ActionButton.svelte'
  import GrammarSentence from './GrammarSentence.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import WritingState from './WritingState.svelte'

  interface Props {
    point: GrammarPoint
  }
  let { point }: Props = $props()

  loadOwnSentences()

  const own = $derived(
    (ownSentences.value ?? []).filter((item) => item.point === point.id),
  )
  const words = new GrammarWords()
  /** What was asked for, because sentences are also removed and loaded again. */
  let asked = new Set<string>()

  $effect(() => {
    const needed = own.flatMap(({ marked }) => readWords(marked))
    if (needed.every(({ text }) => asked.has(text))) return
    asked = new Set(needed.map(({ text }) => text))
    untrack(() => words.load(needed))
  })
</script>

<div class="border-t border-surface-300-700 py-2">
  <div class="flex min-h-11 items-center justify-between gap-2">
    <h3 class="heading">
      With your words
      {#if own.length}
        <span class="text-sm tabular-nums">
          {own.length}/{MAX_OWN_SENTENCES}
        </span>
      {/if}
    </h3>
    <ActionButton
      label="New sentences with your words with AI"
      isDisabled={!!sentenceWriting.value.isBusy ||
        own.length >= MAX_OWN_SENTENCES}
      onclick={() => writeSentences([point], SENTENCES_AT_ONCE)}
    >
      <Bot class="size-4" />
      New sentences
    </ActionButton>
  </div>
  <WritingState
    status={sentenceWriting.value}
    name="sentences"
    onSaveAgain={saveSentencesAgain}
    onDismiss={dismissSentences}
  />
  {#if own.length >= MAX_OWN_SENTENCES}
    <p class="text-sm">Delete some to make room for new ones.</p>
  {/if}
  <ul class="divide-y divide-surface-300-700">
    {#each own as sentence (sentence.id)}
      <li class="animate-rise-in py-2">
        <GrammarSentence marked={sentence.marked} {words}>
          <div class="flex items-center">
            <p class="min-w-0 flex-1">
              <span class="opacity-80">{sentence.en}</span>
              {@render aiBadge()}
            </p>
            <button
              type="button"
              class="btn-icon size-11 shrink-0"
              aria-label="Delete this sentence"
              title="Delete this sentence"
              onclick={() => removeSentence(sentence)}
            >
              <Trash2 class="size-4 opacity-60" />
            </button>
          </div>
        </GrammarSentence>
      </li>
    {/each}
  </ul>
</div>
