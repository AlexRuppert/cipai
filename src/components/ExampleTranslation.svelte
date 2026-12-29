<!-- Below the example of an entry: its translation, and what AI says about the sentence. -->
<script lang="ts">
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import {
    canExplain,
    type SentenceExplanation,
  } from '@/lib/reader/sentence-explanation'
  import type { SentencePiece } from '@/lib/reader/sentence-parts'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import {
    deleteExampleExplanation,
    exampleState,
    explainExample,
  } from '@/stores/example-explanations'
  import type { Snippet } from 'svelte'
  import AiAskButton from './AiAskButton.svelte'
  import AiProblem from './AiProblem.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import SentenceDetails from './SentenceDetails.svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    phrase: PhraseDto.Output.Get
    /** The words of the example. */
    pieces: SentencePiece<PhraseDto.Output.Get>[]
  }
  let { phrase, pieces }: Props = $props()

  const status = $derived(exampleState(phrase))
  const explanation = $derived(status.answer)
  const charText = $derived(phrase.example?.charText ?? '')
</script>

{#snippet popup(
  entry: PhraseDto.Output.Get | null | undefined,
  content: Snippet,
)}
  {#if entry}
    <WordPopup phrase={entry} class="min-h-11 text-left">
      {@render content()}
    </WordPopup>
  {:else}
    <p>{@render content()}</p>
  {/if}
{/snippet}

{#snippet wordElement(word: string, content: Snippet)}
  {const known = $derived(pieces.find(({ text }) => text === word)?.entry)}
  {#if known}
    {@render popup(known, content)}
  {:else}
    <svelte:boundary>
      <!-- AI names no pinyin, so the most frequent reading is found -->
      {const entry = $derived(
        await LocalDictionaryApi.findWord({ charText: word, pinyinText: '' }),
      )}
      {@render popup(entry, content)}
      {#snippet pending()}<p class="min-h-11">{@render content()}</p>{/snippet}
      {#snippet failed()}<p>{@render content()}</p>{/snippet}
    </svelte:boundary>
  {/if}
{/snippet}

{#snippet details(explanation: SentenceExplanation)}
  <SentenceDetails
    {explanation}
    {pieces}
    isLoading={status.isLoading}
    onAgain={() => explainExample(phrase)}
    onDelete={() => deleteExampleExplanation(phrase)}
    {wordElement}
  >
    <p>{@render aiBadge()} {explanation.translation}</p>
  </SentenceDetails>
{/snippet}

<div class="relative">
  <div class="flex items-center">
    <p class="min-w-0 grow opacity-80">
      {phrase.example?.translation}
    </p>
    {#if !explanation && canExplain(charText)}
      <AiAskButton
        label="Explain"
        busyLabel="Explaining…"
        title="Explain the sentence"
        isBusy={status.isLoading}
        onclick={() => explainExample(phrase)}
      />
    {/if}
  </div>
  {#if status.isLoading}<LoadingBar />{/if}
  {#if explanation}
    <div class="animate-rise-in">
      {@render details(explanation)}
    </div>
  {/if}
  <AiProblem {status} />
</div>
