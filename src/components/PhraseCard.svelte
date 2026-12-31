<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { RecognitionAttemptResult } from '@/lib/speech/speech-recognition'

  import { hotkey } from '@/lib/shortcuts'
  import AddToLibraryButton from './AddToLibraryButton.svelte'
  import Card from './Card.svelte'
  import {
    aiBadge,
    posElement,
    wordDisplay,
    wordFooterElement,
  } from './InfoCard.svelte'
  import CopyButton from './CopyButton.svelte'
  import CorrectButton from './CorrectButton.svelte'
  import Disclosure from './Disclosure.svelte'
  import ExampleSentence from './ExampleSentence.svelte'
  import ExampleTranslation from './ExampleTranslation.svelte'
  import GrammarLinks from './GrammarLinks.svelte'
  import Meanings from './Meanings.svelte'
  import ReadButton from './ReadButton.svelte'
  import { assign } from 'radashi'
  import Pronounce from './Pronounce.svelte'
  import Check from '@lucide/svelte/icons/check'
  import { describeHsk } from '@/lib/dictionary/hsk'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { characterDisplayOptions } from '@/stores/app'
  import { withCorrections } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import WordActions from './WordActions.svelte'
  import WordExplanation from './WordExplanation.svelte'
  interface Props extends CustomElement {
    phrase: PhraseDto.Output.Get
    enableAddToLibrary?: boolean
    /** Entries added to the library since the phrase was loaded. */
    addedKeys?: ReadonlySet<string>
    onAdded?: (key: string) => void
    /** Whether the word can be selected to be compared with others. */
    canCompare?: boolean
  }
  let {
    phrase: loadedPhrase,
    class: className,
    enableAddToLibrary = true,
    addedKeys,
    onAdded,
    canCompare = false,
    ...rest
  }: Props = $props()

  const phrase = $derived(withExplanation(withCorrections(loadedPhrase)))
  const isJustAdded = $derived(!!addedKeys?.has(phrase.key))
  const isInLibrary = $derived(!!phrase.hasFlashcards || isJustAdded)

  /** A new answer of the AI is saved, and can be corrected, once it is added. */
  const canCorrect = $derived(
    phrase.source === 'LLM' && (phrase.id > 0 || isJustAdded),
  )

  let pronunciationAttempt = $state<RecognitionAttemptResult | null>(null)

  function handlePronounciationAttempt(result: RecognitionAttemptResult) {
    // hide feedback pills entirely once the phrase is pronounced correctly
    pronunciationAttempt = result.isFullMatch ? null : result
  }
</script>

{#snippet segmentChip(segment: PhraseDto.Output.GetSegment)}
  <span class="chip preset-tonal-brand text-lg py-0">
    {segment.charText}
  </span>
{/snippet}

{#snippet segmentCard(segment: PhraseDto.Output.GetSegment)}
  <div
    class="flex flex-col gap-1 rounded-lg border border-secondary-200/10 bg-secondary-900/20 grow basis-[min(16rem,100%)]"
  >
    {#snippet wordDisplayButtons()}
      {const addAbleSegment = $derived(assign(segment, { segments: [] }))}

      <CopyButton
        charText={segment.charText}
        pinyinText={segment.pinyinText}
        class="btn-icon-xl"
      />
      <ReadButton
        charText={segment.charText}
        pinyinText={segment.pinyinText}
        class="btn-icon-xl"
      />
      {#if enableAddToLibrary}
        {const isAdded = $derived(!!addedKeys?.has(segment.key))}
        <AddToLibraryButton
          phrase={addAbleSegment}
          isInLibrary={isAdded || segment.hasFlashcards}
          isJustAdded={isAdded}
          onAdded={() => onAdded?.(segment.key)}
          class="btn-icon-xl"
        />
      {/if}
    {/snippet}
    {@render wordDisplay(
      segment.charText,
      segment.pinyinText,
      'text-xl',
      wordDisplayButtons,
    )}
    <Meanings word={segment} class="py-2!" />
    {@render posElement(segment.pos)}
    {#if segment.source === 'LLM'}
      <div class="flex items-center justify-between pl-2">
        {#if phrase.source !== 'LLM'}{@render aiBadge()}{/if}
        {#if segment.id > 0}
          <CorrectButton entry={segment} class="ml-auto" />
        {/if}
      </div>
    {/if}
  </div>
{/snippet}

{#snippet segmentList(segments: PhraseDto.Output.Get['segments'])}
  <div class="flex flex-wrap gap-2 m-2">
    {#each segments as segment}
      {@render segmentCard(segment)}
    {/each}
  </div>
{/snippet}

{#snippet actions()}
  <WordActions {phrase} {canCompare} {canCorrect} />
{/snippet}

<Card
  class={[
    'preset-tonal  rounded-lg overflow-hidden',
    isInLibrary && 'bg-linear-120 from-pink-900/40!',
    className,
  ]}
  border
  {...rest}
>
  <div class="flex flex-col">
    {#snippet wordDisplayButtons()}
      <div
        class="grid grid-cols-2 grid-rows-2 place-items-center opacity-80 text-secondary-400"
      >
        <Pronounce
          pinyinText={phrase.pinyinText}
          class="btn-icon-xl!"
          onAttempt={handlePronounciationAttempt}
          onStop={() => (pronunciationAttempt = null)}
        />
        <CopyButton
          charText={phrase.charText}
          pinyinText={phrase.pinyinText}
          class="btn-icon-xl"
        />
        <ReadButton
          charText={phrase.charText}
          pinyinText={phrase.pinyinText}
          class="btn-icon-xl"
          key="P"
        />
        {#if enableAddToLibrary}
          <AddToLibraryButton
            {phrase}
            {isInLibrary}
            {isJustAdded}
            onAdded={() => onAdded?.(phrase.key)}
            {...hotkey('A', 'Add to library')}
            class="btn-icon-xl"
          />
        {/if}
      </div>
    {/snippet}
    {#snippet pronunciationBadge(index: number)}
      {const match = $derived(pronunciationAttempt?.matches[index])}
      {#if match}
        {const toneNumber = $derived(
          (+(match.matched.actualMatch.slice(-1) || 5) || 5) as
            1 | 2 | 3 | 4 | 5,
        )}
        {const toneMarks = $derived(
          convertPinyinToToneMarks(match.matched.actualMatch) ||
            match.matched.actualMatch ||
            '?',
        )}
        <span
          class={[
            'chip h-5 min-w-5 inline-flex items-center justify-center rounded-full px-2 ring-1',
            match.matched.isMatched
              ? 'bg-green-500/20 ring-green-400/50'
              : 'bg-red-500/20 ring-red-400/50',
          ]}
        >
          {#if match.matched.isMatched}
            <Check class="size-3 text-green-400" />
          {:else}
            <span
              class={[
                'text-xs font-medium leading-none',
                characterDisplayOptions.value.colorTonesClasses[toneNumber],
              ]}
            >
              {toneMarks}
            </span>
          {/if}
        </span>
      {/if}
    {/snippet}
    {@render wordDisplay(
      phrase.charText,
      phrase.pinyinText,
      'text-4xl',
      wordDisplayButtons,
      pronunciationAttempt ? pronunciationBadge : undefined,
    )}
    <hr class="hr" />
    {#if phrase.segments.length > 0}
      <Disclosure class="flex flex-wrap gap-2">
        {#snippet summary()}
          {#each phrase.segments as segment}
            {@render segmentChip(segment)}
          {/each}
        {/snippet}
        {@render segmentList(phrase.segments)}
      </Disclosure>
    {/if}
    <hr class="hr" />
    <Meanings word={phrase} />
    <GrammarLinks word={phrase} />
    {#if phrase.example}
      <hr class="hr" />
      {const example = $derived(phrase.example)}
      <Disclosure class="leading-snug">
        {#snippet summary()}
          <span class="text-xl group-open:hidden" lang="zh">
            {example.charText}
          </span>
          <!-- the sentence itself is right below then -->
          <span class="hidden text-sm opacity-60 group-open:inline">
            Example
          </span>
        {/snippet}
        <div class="pb-2 pl-2">
          <ExampleSentence {example} markedText={phrase.charText}>
            {#snippet translationElement(pieces)}
              <ExampleTranslation {phrase} {pieces} />
            {/snippet}
          </ExampleSentence>
        </div>
      </Disclosure>
    {/if}
    <WordExplanation {phrase} />
  </div>
  {@render wordFooterElement(phrase, describeHsk(phrase), actions)}
</Card>
