<!-- Below the example of an entry: its translation, and what AI says about the sentence. -->
<script lang="ts">
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { ReaderApi } from '@/lib/api/reader'
  import { wordOf } from '@/lib/reader/reading'
  import {
    canExplain,
    type SentenceExplanation,
  } from '@/lib/reader/sentence-explanation'
  import {
    piecesOf,
    withPinyin,
    type SentencePiece,
  } from '@/lib/reader/sentence-parts'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { llmApiKey } from '@/stores/app'
  import {
    deleteExampleExplanation,
    exampleState,
    explainExample,
  } from '@/stores/example-explanations'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import type { Snippet } from 'svelte'
  import AiKeyNeeded from './AiKeyNeeded.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import SentenceDetails from './SentenceDetails.svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    phrase: PhraseDto.Output.Get
  }
  let { phrase }: Props = $props()

  type Piece = SentencePiece<PhraseDto.Output.Get>

  const status = $derived(exampleState(phrase))
  const explanation = $derived(status.explanation)
  const charText = $derived(phrase.example?.charText ?? '')
  const pinyinText = $derived(phrase.example?.pinyinText ?? '')
  /** While the words are not known. */
  const whole = $derived<Piece[]>([{ text: charText, pinyin: pinyinText }])

  /** The words with their entries, and with the pinyin of the example. */
  async function loadPieces(
    charText: string,
    pinyinText: string,
  ): Promise<Piece[]> {
    const result = await ReaderApi.read(charText)
    if (!result) return whole
    const byId = new Map(result.words.map((word) => [word.id, word]))
    const words = result.tokens.map((token) => wordOf(token, byId, {}))
    return withPinyin(piecesOf(result.tokens, words), pinyinText)
  }
</script>

{#snippet wordElement(word: string, content: Snippet)}
  <svelte:boundary>
    <!-- AI names no pinyin, so the most frequent reading is found -->
    {const entry = $derived(
      await LocalDictionaryApi.findWord({ charText: word, pinyinText: '' }),
    )}
    {#if entry}
      <WordPopup phrase={entry} class="min-h-11 text-left">
        {@render content()}
      </WordPopup>
    {:else}
      <p>{@render content()}</p>
    {/if}
    {#snippet pending()}<p class="min-h-11">{@render content()}</p>{/snippet}
    {#snippet failed()}<p>{@render content()}</p>{/snippet}
  </svelte:boundary>
{/snippet}

{#snippet details(explanation: SentenceExplanation, pieces: Piece[])}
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
    <p class="min-w-0 grow text-lg text-primary-50">
      {phrase.example?.translation}
    </p>
    {#if !explanation && canExplain(charText)}
      <button
        type="button"
        class="flex h-11 shrink-0 items-center gap-1.5 px-2 text-violet-200 opacity-80 transition-opacity disabled:opacity-40"
        aria-label={status.isLoading
          ? 'Explaining the sentence'
          : 'Explain the sentence'}
        disabled={status.isLoading}
        onclick={() => explainExample(phrase)}
      >
        <Sparkles class="size-4" />
        {status.isLoading ? 'Explaining…' : 'Explain'}
      </button>
    {/if}
  </div>
  {#if status.isLoading}<LoadingBar />{/if}
  {#if explanation}
    <div class="animate-rise-in">
      {#if explanation.parts}
        <svelte:boundary>
          {const pieces = $derived(await loadPieces(charText, pinyinText))}
          {@render details(explanation, pieces)}
          {#snippet pending()}{@render details(explanation, whole)}{/snippet}
          {#snippet failed()}{@render details(explanation, whole)}{/snippet}
        </svelte:boundary>
      {:else}
        {@render details(explanation, whole)}
      {/if}
    </div>
  {/if}
  {#if status.needsKey && !llmApiKey.value}
    <AiKeyNeeded />
  {:else if status.error}
    <p class="animate-rise-in text-sm text-error-100" role="alert">
      {status.error}
    </p>
  {/if}
</div>
