<!-- The sentence around the tapped word, to hear it or to have it explained by AI. -->
<script lang="ts">
  import { canExplain } from '@/lib/reader/sentence-explanation'
  import type { SentencePiece } from '@/lib/reader/sentence-parts'
  import { readAloud } from '@/lib/speech/tts'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import {
    deleteSentenceExplanation,
    explainInText,
    sentenceState,
  } from '@/stores/text-help'
  import AudioLines from '@lucide/svelte/icons/audio-lines'
  import { pushWithQueryParams } from '@/lib/query-params'
  import { ExampleWords } from '@/lib/reader/example-words.svelte'
  import ChineseWord from './ChineseWord.svelte'
  import AiAskButton from './AiAskButton.svelte'
  import AiProblem from './AiProblem.svelte'
  import CopyButton from './CopyButton.svelte'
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
  /** The answer starts open only where the user asked for it. */
  let hasAsked = $state<boolean>(false)

  function ask() {
    hasAsked = true
    explainInText(sentence, textId)
  }
</script>

<section class="relative" aria-label="Sentence">
  <div class="flex items-center">
    <p class="min-w-0 flex-1 truncate pl-3" lang="zh">{sentence}</p>
    {#if !explanation && canExplain(sentence)}
      <AiAskButton
        label="Explain"
        busyLabel="Explaining…"
        title="Explain the sentence"
        isBusy={status?.isLoading}
        onclick={ask}
      />
    {/if}
    <button
      type="button"
      class="btn-icon size-11 shrink-0"
      aria-label="Read the sentence aloud"
      title="Read the sentence aloud"
      onclick={() => readAloud(sentence)}
    >
      <AudioLines class="size-5" />
    </button>
    <CopyButton
      charText={sentence}
      pinyinText={pieces.flatMap(({ pinyin }) => pinyin || []).join(' ')}
      class="opacity-60"
    />
  </div>
  {#if status?.isLoading}<LoadingBar />{/if}
  {#if explanation}
    <div class="animate-rise-in pl-1">
      {#if easierWords}
        <!-- English only after another tap, so that the user stays in Chinese -->
        <p
          class="flex flex-wrap items-start gap-1 py-1 pl-2"
          lang="zh"
          title="In easier Chinese"
        >
          {@render aiBadge()}
          {#each easierWords.pieces as piece}<ChineseWord {...piece} />{/each}
        </p>
      {/if}
      <Disclosure
        open={hasAsked}
        class="line-clamp-2 leading-snug wrap-anywhere group-open:line-clamp-none"
      >
        {#snippet summary()}
          {#if easier}
            In English
          {:else}
            {@render aiBadge()}
            {explanation.translation}
          {/if}
        {/snippet}
        <div class="pl-2">
          <SentenceDetails
            {explanation}
            {pieces}
            {addedKeys}
            {onAdded}
            isLoading={status?.isLoading}
            onAgain={ask}
            onDelete={() => deleteSentenceExplanation(sentence, textId)}
          >
            {#if easier}<p>{explanation.translation}</p>{/if}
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
        </div>
      </Disclosure>
    </div>
  {/if}
  <AiProblem {status} class="px-3" />
  <hr class="hr" />
</section>
