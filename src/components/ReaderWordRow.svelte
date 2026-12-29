<!-- A word to prepare before reading: one row, or its whole card with its place in the text. -->
<script lang="ts">
  import { LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import { statusOf } from '@/lib/reader/reading'
  import type { WordToPrepare } from '@/lib/reader/words-to-prepare'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { withCorrection } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import CardIcon from './CardIcon.svelte'
  import ChineseWord from './ChineseWord.svelte'
  import PhraseCard from './PhraseCard.svelte'
  import SentenceLine from './SentenceLine.svelte'
  import WordInText from './WordInText.svelte'
  import WordLines from './WordLines.svelte'

  interface Props {
    entry: WordToPrepare<ReaderDto.Word>
    loaded: LoadedText
    isOpen: boolean
    isChosen: boolean
    onToggle: () => void
    onChoose: () => void
  }
  let { entry, loaded, isOpen, isChosen, onToggle, onChoose }: Props = $props()

  const word = $derived(entry.word)
  const help = $derived(entry.help)
  const place = $derived(isOpen ? loaded.firstSentenceWith(word.id) : undefined)
</script>

<div
  class={[
    'flex items-center transition-colors duration-150 motion-reduce:transition-none',
    isChosen && 'bg-primary-500/15',
  ]}
>
  {#if statusOf(word) === 'new'}
    <label
      class="flex size-11 shrink-0 cursor-pointer items-center justify-center"
    >
      <input
        type="checkbox"
        class="checkbox size-5"
        aria-label={`Choose ${word.charText}`}
        checked={isChosen}
        onchange={onChoose}
      />
    </label>
  {:else}
    <span class="w-3 shrink-0"></span>
  {/if}
  <button
    type="button"
    class={[
      'flex min-w-0 flex-1 items-center gap-2',
      isOpen ? 'min-h-11' : 'min-h-14 py-1',
    ]}
    aria-label={isOpen ? word.charText : undefined}
    aria-expanded={isOpen}
    onclick={onToggle}
  >
    <!-- an open card has the word itself -->
    <span class="min-w-0 flex-1 text-left">
      {#if !isOpen}
        <WordLines word={withExplanation(withCorrection(word))} />
        {#if help?.literal}
          <span class="block truncate text-sm text-violet-200">
            {help.literal}
          </span>
        {/if}
      {/if}
    </span>
    <span
      class={[
        'flex shrink-0 text-xs opacity-70',
        isOpen ? 'gap-2' : 'flex-col items-end',
      ]}
    >
      {#if entry.count > 1}
        <span title={`${entry.count} times in this text`}>{entry.count}×</span>
      {/if}
      {#if word.level !== null}<span>{LEVEL_NAMES[word.level]}</span>{/if}
    </span>
    <span class="flex w-11 shrink-0 justify-center">
      <CardIcon
        name="chevron-down"
        class={[
          'size-5 opacity-60 transition-transform duration-150 motion-reduce:transition-none',
          isOpen && 'rotate-180',
        ]}
      />
    </span>
  </button>
</div>
{#if isOpen}
  <div class="animate-rise-in pb-3">
    <PhraseCard
      phrase={word}
      addedKeys={loaded.addedKeys}
      onAdded={loaded.markAdded}
    />
    <WordInText {help} definitions={word.definitions} class="px-3" />
    {#if place}
      <div class="pl-3">
        <!-- without the translation, which would give the text away -->
        <SentenceLine words={place}>
          {#snippet word({ text, pinyin, entry })}
            <ChineseWord {text} {pinyin} {entry} />
          {/snippet}
        </SentenceLine>
      </div>
    {/if}
  </div>
{/if}
