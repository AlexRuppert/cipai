<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { RecognitionAttemptResult } from '@/lib/speech/speech-recognition'

  import AddToLibraryButton from './AddToLibraryButton.svelte'
  import Card from './Card.svelte'
  import {
    definitionsElement,
    exampleElement,
    posElement,
    wordDisplay,
    wordFooterElement,
  } from './InfoCard.svelte'
  import CopyButton from './CopyButton.svelte'
  import ReadButton from './ReadButton.svelte'
  import { assign } from 'radashi'
  import Pronounce from './Pronounce.svelte'
  interface Props extends CustomElement {
    phrase: PhraseDto.Output.Get
    enableAddToLibrary?: boolean
  }
  let {
    phrase,
    class: className,
    enableAddToLibrary = true,
    ...rest
  }: Props = $props()

  function handlePronounciationAttempt(result: RecognitionAttemptResult) {
    console.log(result)
  }
</script>

{#snippet segmentChip(segment: PhraseDto.Output.GetSegment)}
  <button
    type="button"
    class="chip preset-tonal-brand hover:preset-tonal text-lg py-0 pointer-events-none"
  >
    {segment.charText}
  </button>
{/snippet}

{#snippet segmentCard(segment: PhraseDto.Output.GetSegment)}
  <div
    class="flex flex-col gap-1 rounded-lg border border-secondary-200/10 bg-secondary-900/20 grow basis-[min(16rem,100%)]"
  >
    {#snippet wordDisplayButtons()}
      {@const addAbleSegment = assign(segment, { segments: [] })}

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
        <AddToLibraryButton phrase={addAbleSegment} class="btn-icon-xl" />
      {/if}
    {/snippet}
    {@render wordDisplay(
      segment.charText,
      segment.pinyinText,
      'text-xl',
      wordDisplayButtons,
    )}
    {@render definitionsElement(
      segment.definitions,
      'py-2! max-h-32 overflow-auto',
    )}
    {@render posElement(segment.pos)}
  </div>
{/snippet}

{#snippet segmentList(segments: PhraseDto.Output.Get['segments'])}
  <div class="flex flex-wrap gap-2 m-2">
    {#each segments as segment}
      {@render segmentCard(segment)}
    {/each}
  </div>
{/snippet}

<Card
  class={[
    'preset-tonal  rounded-lg overflow-hidden',
    phrase.hasFlashcards && 'bg-linear-120 from-pink-900/40!',
    className,
  ]}
  border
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
        />
        {#if enableAddToLibrary && !phrase.hasFlashcards}
          <AddToLibraryButton {phrase} class="btn-icon-xl" />
        {/if}
      </div>
    {/snippet}
    {@render wordDisplay(
      phrase.charText,
      phrase.pinyinText,
      'text-4xl',
      wordDisplayButtons,
    )}
    <hr class="hr" />
    {#if phrase.segments.length > 0}
      <details class="disclosure group">
        <summary
          class="group-open:bg-primary-700/20 rounded-none! px-2! text-xl! cursor-pointer disclosure-summary flex flex-wrap gap-2"
        >
          {#each phrase.segments as segment}
            {@render segmentChip(segment)}
          {/each}
        </summary>

        {@render segmentList(phrase.segments)}
      </details>
    {/if}
    <hr class="hr" />
    {@render definitionsElement(phrase.definitions)}
    {#if phrase.example}
      <hr class="hr" />
      {@render exampleElement({
        charText: phrase.example?.charText ?? '',
        pinyinText: phrase.example?.pinyinText ?? '',
        translation: phrase.example?.translation ?? '',
      })}
    {/if}
    <hr class="hr" />
  </div>
  {@render wordFooterElement(phrase)}
</Card>
