<!-- What AI says about the sentence around the tapped word. Only shown on a tap, because it gives the text away. -->
<script lang="ts">
  import type { SentencePiece } from '@/lib/reader/sentence-parts'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import {
    deleteSentenceExplanation,
    explainInText,
    sentenceState,
  } from '@/stores/text-help'
  import { pushWithQueryParams } from '@/lib/query-params'
  import { ExampleWords } from '@/lib/reader/example-words.svelte'
  import ChineseWord from './ChineseWord.svelte'
  import AiProblem from './AiProblem.svelte'
  import Disclosure from './Disclosure.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import SentenceDetails from './SentenceDetails.svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    sentence: string
    /** Its words, as the text shows them. */
    pieces: SentencePiece<ReaderDto.Word>[]
    /** Null while the text is only on this device. */
    textId: number | null
    /** Of the whole text. */
    words: ReaderDto.Word[]
    addedKeys: ReadonlySet<string>
    onAdded: (key: string) => void
  }
  let { sentence, pieces, textId, words, addedKeys, onAdded }: Props = $props()

  const status = $derived(sentenceState(sentence))
  const explanation = $derived(status?.answer)
  const easier = $derived(explanation?.simple)
  const easierWords = $derived(easier ? new ExampleWords(easier, '') : null)
</script>

{#snippet details()}
  {#if explanation}
    <SentenceDetails
      {explanation}
      {pieces}
      {addedKeys}
      {onAdded}
      isLoading={status?.isLoading}
      onAgain={() => explainInText(sentence, textId)}
      onDelete={() => deleteSentenceExplanation(sentence, textId)}
    >
      <p class="text-base leading-snug">
        {#if !easier}{@render aiBadge()}{/if}
        {explanation.translation}
      </p>
      {#snippet wordElement(word, content)}
        {const entry = $derived(words.find((w) => w.charText === word))}
        {#if entry}
          <WordPopup
            phrase={entry}
            {addedKeys}
            {onAdded}
            class="min-h-11 text-left"
          >
            {@render content()}
          </WordPopup>
        {:else}
          <button
            type="button"
            class="min-h-11 text-left"
            title="Search"
            onclick={() => pushWithQueryParams('/search', { q: word })}
          >
            {@render content()}
          </button>
        {/if}
      {/snippet}
    </SentenceDetails>
  {/if}
{/snippet}

<section class="relative" aria-label="Sentence">
  {#if status?.isLoading}<LoadingBar />{/if}
  {#if easierWords}
    <!-- English only after another tap, so that the user stays in Chinese -->
    <div class="animate-rise-in pl-1">
      <p
        class="flex flex-wrap items-start gap-1 py-1 pl-2"
        lang="zh"
        title="In easier Chinese"
      >
        {@render aiBadge()}
        {#each easierWords.pieces as piece}<ChineseWord {...piece} />{/each}
      </p>
      <Disclosure>
        {#snippet summary()}In English{/snippet}
        <div class="pl-2">{@render details()}</div>
      </Disclosure>
    </div>
  {:else if explanation}
    <div class="animate-rise-in pl-3">{@render details()}</div>
  {/if}
  <AiProblem {status} class="px-3" />
  <hr class="hr" />
</section>
